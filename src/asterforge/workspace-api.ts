import { getBakedSessionApiKey } from "#/api/agent-server-config";
export class WorkspaceError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly status: number,
  ) {
    super(message);
  }
}
export async function workspaceRequest(path: string, init?: RequestInit) {
  const key = getBakedSessionApiKey();
  if (
    !key ||
    !["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname)
  )
    throw new WorkspaceError(
      "Open an authenticated local workspace for database persistence.",
      "LOCAL_ONLY",
      403,
    );
  const headers = new Headers(init?.headers);
  headers.set("X-Session-API-Key", key);
  const response = await fetch(
    import.meta.env.BASE_URL.replace(/\/$/, "") +
      "/asterforge-workspace/" +
      path,
    { ...init, headers, cache: "no-store" },
  );
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new WorkspaceError(
      data.error ?? "Workspace unavailable.",
      data.code ?? "",
      response.status,
    );
  }
  return response;
}
export async function readState<T>(key: string) {
  return (
    await workspaceRequest(
      "state/" + encodeURIComponent(key.replace(/^asterforge:/, "")),
    )
  ).json() as Promise<{ revision: number; value: T | null }>;
}
export async function writeState<T>(key: string, revision: number, value: T) {
  return (
    await workspaceRequest(
      "state/" + encodeURIComponent(key.replace(/^asterforge:/, "")),
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revision, value }),
      },
    )
  ).json() as Promise<{ revision: number; value: T }>;
}
export const isLocalMode = (e: unknown) =>
  e instanceof WorkspaceError && ["DISABLED", "LOCAL_ONLY"].includes(e.code);
