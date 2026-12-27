import { useEffect, useState } from "react";
import { workspaceRequest } from "./workspace-api";
type Metrics = {
  counts: Record<string, number>;
  trend: { day: string; count: number }[];
  executions: { status: string; count: number }[];
  updatedAt: string;
};
type Health = {
  database: string;
  uptimeSeconds: number;
  memory: { total: number; free: number };
  disk: { total: number; free: number } | null;
  updatedAt: string;
};
function useResource<T>(path: string) {
  const [data, setData] = useState<T | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const value = (await (await workspaceRequest(path)).json()) as T;
        if (!stopped) {
          setData(value);
          setError("");
        }
      } catch (e) {
        if (!stopped) {
          setData(null);
          setError(e instanceof Error ? e.message : "Unavailable");
        }
      } finally {
        if (!stopped) timer = setTimeout(() => void refresh(), 15000);
      }
    }
    void refresh();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [path]);
  return { data, error };
}
export function useWorkspaceMetrics() {
  return useResource<Metrics>("metrics");
}
export function useWorkspaceHealth() {
  return useResource<Health>("status");
}
