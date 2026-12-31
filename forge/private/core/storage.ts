import {
  S3Client,
  GetObjectCommand,
  PutObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { randomUUID, createHmac } from "node:crypto";
import { z } from "zod";
import { env, fail, one, type DB } from "./db.ts";
import { id } from "./auth.ts";
function client() {
  if ((env.STORAGE_PROVIDER || "local") === "local") {
    if (env.NODE_ENV === "production" || env.RENDER)
      fail(503, "Configure object storage");
    return;
  }
  if (
    !["r2", "s3"].includes(env.STORAGE_PROVIDER!) ||
    !env.S3_BUCKET ||
    !env.S3_ACCESS_KEY_ID ||
    !env.S3_SECRET_ACCESS_KEY ||
    (env.S3_ENDPOINT && !env.S3_ENDPOINT.startsWith("https://"))
  )
    fail(503, "Storage unavailable");
  return new S3Client({
    endpoint: env.S3_ENDPOINT || undefined,
    region: env.S3_REGION || "auto",
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    },
  });
}
const root = resolve(env.LOCAL_STORAGE_DIR || ".aster-files");
const location = (f: any) => ({
  Bucket: env.S3_BUCKET!,
  Key:
    (f.original_public ? "public/" : "private/") +
    id.parse(f.owner) +
    "/" +
    id.parse(f.id),
});
export const folderName = z
  .string()
  .trim()
  .max(180)
  .refine(
    (v) =>
      !v ||
      v
        .split("/")
        .every(
          (x) =>
            /^[\p{L}\p{N} _.-]{1,60}$/u.test(x) &&
            x.trim() === x &&
            x !== "." &&
            x !== "..",
        ),
  );
export async function upload(c: DB, owner: string, input: unknown) {
  const b = z
    .object({
      name: z.string().regex(/^[\w .-]{1,120}$/),
      previous: id.optional(),
      folder: folderName.default(""),
      public: z.boolean().default(false),
      data: z.string().regex(/^[a-zA-Z0-9+/]+=*$/),
      mime: z.enum([
        "image/png",
        "image/jpeg",
        "image/webp",
        "application/pdf",
        "text/plain",
        "application/json",
      ]),
    })
    .parse(input);
  const bytes = Buffer.from(b.data, "base64");
  if (!bytes.length || bytes.length > 5 * 1024 * 1024)
    fail(413, "File size limit");
  const prefix = {
    "image/png": "89504e470d0a1a0a",
    "image/jpeg": "ffd8ff",
    "image/webp": "52494646",
    "application/pdf": "25504446",
    "text/plain": "",
    "application/json": "",
  }[b.mime];
  if (
    !bytes.subarray(0, 8).toString("hex").startsWith(prefix) ||
    (b.mime === "image/webp" && bytes.subarray(8, 12).toString() !== "WEBP")
  )
    fail(415, "Invalid format");
  if (!prefix)
    try {
      const text = new TextDecoder("utf8", { fatal: true }).decode(bytes);
      if (b.mime === "application/json") JSON.parse(text);
    } catch {
      fail(415, "Invalid document");
    }
  const postgres = env.STORAGE_PROVIDER === "postgres";
  if (postgres) {
    await c.query("select pg_advisory_xact_lock(834010)");
    const usage = await one(
      c,
      `select coalesce(sum(bytes),0) as total,
      coalesce(sum(bytes) filter(where owner=$1),0) as personal
      from files join file_contents on files.id=file_contents.file_id`,
      [owner],
    );
    if (
      Number(usage.personal) + bytes.length > 10485760 ||
      Number(usage.total) + bytes.length > 104857600
    )
      fail(413, "Storage quota reached");
  }
  const fileId = randomUUID();
  let series = fileId,
    revision = 1,
    folder = b.folder;
  if (b.previous) {
    await c.query("select id from users where id=$1 for update", [owner]);
    const prior = await one(
      c,
      "select series,folder from files where owner=$1 and id=$2 and trashed is null for update",
      [owner, b.previous],
    );
    series = prior.series;
    folder = prior.folder;
    revision = (
      await one(
        c,
        "select max(revision)+1 as n from files where owner=$1 and series=$2",
        [owner, series],
      )
    ).n;
  }
  const f = await one(
    c,
    "insert into files(id,owner,name,mime,bytes,public,original_public,folder,series,revision) values($1,$2,$3,$4,$5,$6,$6,$7,$8,$9) returning *",
    [
      fileId,
      owner,
      b.name,
      b.mime,
      bytes.length,
      b.public,
      folder,
      series,
      revision,
    ],
  );
  if (postgres) {
    await c.query("insert into file_contents(file_id,payload) values($1,$2)", [
      f.id,
      bytes,
    ]);
    return f;
  }
  const s = client(),
    path = location(f);
  if (s)
    await s.send(
      new PutObjectCommand({
        ...path,
        Body: bytes,
        ContentType: b.mime,
        ContentDisposition: "attachment",
      }),
    );
  else {
    await mkdir(resolve(root, path.Key, ".."), { recursive: true });
    await writeFile(resolve(root, path.Key), bytes, {
      flag: "wx",
      mode: 0o600,
    });
  }
  return f;
}
function sign(key: string, expires: number) {
  if (!env.SESSION_SECRET) fail(503);
  return createHmac("sha256", env.SESSION_SECRET)
    .update(key + ":" + expires)
    .digest("hex");
}
export async function download(
  c: DB,
  owner: string | undefined,
  key: string,
  query: URLSearchParams,
  remove = false,
) {
  const f = await one(c, "select * from files where id=$1", [id.parse(key)]);
  const path = location(f),
    stored = (
      await c.query("select 1 from file_contents where file_id=$1", [key])
    ).rowCount,
    s = stored ? undefined : client(),
    expires = Number(query.get("expires"));
  const signed =
    expires > Date.now() && query.get("sig") === sign(key, expires);
  if (remove) {
    if (f.owner !== owner) fail(403);
    await c.query(
      "update users set profile=profile-'avatar' where id=$1 and profile->>'avatar'=$2",
      [owner, key],
    );
    await c.query("delete from files where id=$1", [key]);
    if (s) await s.send(new DeleteObjectCommand(path));
    else if (!stored) await rm(resolve(root, path.Key), { force: true });
    return { deleted: key };
  }
  if (f.trashed) fail(404);
  if (!f.public && f.owner !== owner && !signed) fail(403);
  if (s)
    return {
      url: await getSignedUrl(s, new GetObjectCommand(path), {
        expiresIn: 120,
      }),
    };
  if (signed && stored)
    return (
      await one(c, "select payload from file_contents where file_id=$1", [key])
    ).payload;
  if (signed) return await readFile(resolve(root, path.Key));
  const until = Date.now() + 120000;
  return {
    url:
      "/api/v1/files/" + key + "?expires=" + until + "&sig=" + sign(key, until),
  };
}
