import { useEffect, useRef, useState } from "react";
import type { V86 } from "v86";
import type { Files } from "./artifacts";

async function image(
  path: string,
  hash: string,
  signal: AbortSignal,
  local?: File,
) {
  const key = new URL("/studio-editor/boot/" + hash, location.origin).href;
  const cache = await window.caches
    ?.open("aster-v86-v1")
    .catch(() => undefined);
  const saved = local ? null : await cache?.match(key).catch(() => null);
  if (local && local.size > 16 * 1024 * 1024)
    throw Error("Image exceeds 16 MiB");
  const response = local
    ? new Response(local)
    : (saved ??
      (await fetch("https://raw.githubusercontent.com/" + path, {
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.any([signal, AbortSignal.timeout(60000)]),
      })));
  if (!response.ok)
    throw Error("Boot image unavailable (" + response.status + ")");
  const buffer = await response.arrayBuffer();
  signal.throwIfAborted();
  const digest = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", buffer)),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
  if (digest !== hash) {
    if (saved) await cache?.delete(key).catch(() => false);
    throw Error("Boot image verification failed");
  }
  if (!saved) await cache?.put(key, new Response(buffer)).catch(() => {});
  signal.throwIfAborted();
  return { buffer };
}
export function Linux({
  files,
  name,
  stage,
}: {
  files: Files;
  name: string;
  stage: (o: Files) => void;
}) {
  const ref = useRef<V86 | null>(null),
    screen = useRef<HTMLTextAreaElement>(null),
    epoch = useRef(0),
    loading = useRef<AbortController | null>(null);
  const [state, status] = useState("Off"),
    [cmd, set] = useState(""),
    [notice, tell] = useState("");
  function stop() {
    epoch.current++;
    loading.current?.abort();
    const vm = ref.current;
    ref.current = null;
    void vm?.destroy();
    status("Off");
  }
  useEffect(
    () => () => {
      epoch.current++;
      loading.current?.abort();
      void ref.current?.destroy();
      ref.current = null;
    },
    [],
  );
  async function boot(local: File[] = []) {
    const id = ++epoch.current;
    const ctrl = new AbortController();
    loading.current = ctrl;
    const imageForBoot = (path: string, hash: string) =>
      image(
        path,
        hash,
        ctrl.signal,
        local.find((f) => path.endsWith("/" + f.name)),
      );
    status("Loading verified Linux image…");
    tell("");
    if (screen.current) screen.current.value = "";
    try {
      const lib = "/studio-editor/libv86.mjs";
      const [{ V86 }, bios, vga_bios, bzimage] = await Promise.all([
        import(/* @vite-ignore */ lib),
        imageForBoot(
          "copy/v86/master/bios/seabios.bin",
          "abbce549d75a0cfe9c2b920002c03a08ffa4de3a9cb76b8cd7704d29700b489b",
        ),
        imageForBoot(
          "copy/v86/master/bios/vgabios.bin",
          "0294200cc57bea6bcf6e5592394952561598205d726b70173c2d55c503fdaa30",
        ),
        imageForBoot(
          "alizafarbati/WebLinux/078457544736404e4c1bc2aa3d8feec17ccf2ac8/images/buildroot-bzimage68.bin",
          "507a759c70ab7a490a233be454d0b5b88bc667956a410b531cb4edc091e2eb1c",
        ),
      ]);
      if (epoch.current !== id) return;
      const vm: V86 = new V86({
        bios,
        vga_bios,
        bzimage,
        wasm_path: "/studio-editor/v86.wasm",
        memory_size: 128 * 1024 * 1024,
        cmdline: "tsc=reliable random.trust_cpu=on",
        filesystem: {},
        disable_keyboard: true,
        disable_mouse: true,
        disable_speaker: true,
        autostart: true,
      });
      ref.current = vm;
      status("Booting…");
      let output = "",
        scheduled = false,
        ready = false;
      vm.add_listener("serial0-output-byte", (byte) => {
        if (epoch.current !== id) return;
        if (byte === 8) output = output.slice(0, -1);
        else if (byte !== 13) output += String.fromCharCode(byte);
        if (!ready && output.endsWith("~% ")) {
          ready = true;
          status("Running");
        }
        if (output.length > 64000) output = output.slice(-40000);
        if (!scheduled) {
          scheduled = true;
          requestAnimationFrame(() => {
            scheduled = false;
            if (!screen.current || epoch.current !== id) return;
            output = output.slice(-40000);
            screen.current.value = output.replace(
              /\x1b\[[0-9;?]*[a-zA-Z]/g,
              "",
            );
            screen.current.scrollTop = screen.current.scrollHeight;
          });
        }
      });
    } catch (cause) {
      const e = cause instanceof Error ? cause : new Error(String(cause));
      if (id === epoch.current) {
        stop();
        tell(e.message);
      }
    }
  }
  const active = state === "Running";
  async function sync(read: boolean) {
    const vm = ref.current;
    if (!vm) return;
    try {
      if (read) {
        const content = await vm.read_file("/source");
        if (content.length > 150000) throw Error("File too large");
        stage({
          [name]: new TextDecoder("utf-8", { fatal: true }).decode(content),
        });
      } else {
        await vm.create_file(
          "/source",
          new TextEncoder().encode(files[name] || ""),
        );
        tell("Copied " + name + " to the 9p share at /mnt/source.");
      }
    } catch (cause) {
      const e = cause instanceof Error ? cause : new Error(String(cause));
      tell(e.message);
    }
  }
  return (
    <div>
      <h3>Linux · v86</h3>
      <p>Temporary browser VM · 128 MiB · no network relay · {state}</p>
      {state === "Off" ? (
        <>
          <button onClick={() => boot()}>Start Linux</button>
          <details>
            <summary>Offline boot</summary>
            <p>
              Choose seabios.bin, vgabios.bin and buildroot-bzimage68.bin. Only
              images matching the pinned checksums are accepted. Verified images
              are cached on this device when supported.
            </p>
            <input
              aria-label="Verified boot images"
              type="file"
              multiple
              accept=".bin"
              onChange={(e) => {
                const files = Array.from(e.target.files || []);
                e.target.value = "";
                if (
                  ![
                    "seabios.bin",
                    "vgabios.bin",
                    "buildroot-bzimage68.bin",
                  ].every((n) => files.some((f) => f.name === n))
                ) {
                  tell("Choose all three boot images.");
                  return;
                }
                void boot(files);
              }}
            />
            <button
              onClick={() =>
                void window.caches
                  ?.delete("aster-v86-v1")
                  .then(() => tell("Boot cache cleared."))
              }
            >
              Clear boot cache
            </button>
          </details>
        </>
      ) : (
        <button onClick={stop}>Power off</button>
      )}
      {(active || state === "Suspended") && (
        <button
          onClick={async () => {
            const vm = ref.current;
            if (!vm) return;
            status("Switching…");
            try {
              if (active) await vm.stop();
              else await vm.run();
              if (ref.current === vm) status(active ? "Suspended" : "Running");
            } catch (cause) {
              const e =
                cause instanceof Error ? cause : new Error(String(cause));
              if (ref.current === vm) {
                tell(e.message);
                status(state);
              }
            }
          }}
        >
          {active ? "Suspend" : "Resume Linux"}
        </button>
      )}
      <textarea
        ref={screen}
        aria-label="Linux output"
        rows={12}
        readOnly
        style={{
          fontFamily: "monospace",
          background: "#090914",
          width: "100%",
        }}
      />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (active) {
            ref.current?.serial0_send(cmd + "\n");
            set("");
          }
        }}
      >
        <input
          aria-label="Linux command"
          disabled={!active}
          value={cmd}
          onChange={(e) => set(e.target.value)}
          placeholder="Enter a Linux command"
        />
        <button disabled={!active}>Run command</button>
      </form>
      <button
        disabled={!active}
        onClick={() => ref.current?.serial0_send("\x03")}
      >
        Ctrl+C
      </button>
      <button disabled={!active} onClick={() => sync(false)}>
        Copy {name} to Linux
      </button>
      <button disabled={!active} onClick={() => sync(true)}>
        Review source as {name}
      </button>
      <p>{notice}</p>
    </div>
  );
}
