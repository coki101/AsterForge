import { useEffect, useState } from "react";
import {
  isDesktopShell,
  readDesktopSystemTelemetry,
  type DesktopSystemTelemetry,
} from "#/utils/desktop-shell";

export function useDesktopTelemetry() {
  const [data, setData] = useState<DesktopSystemTelemetry | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!isDesktopShell()) return;
    let active = true;
    const refresh = async () => {
      try {
        const next = await readDesktopSystemTelemetry();
        if (active) {
          setData(next);
          setError(null);
        }
      } catch (cause) {
        if (active)
          setError(
            cause instanceof Error
              ? cause.message
              : "Desktop telemetry unavailable.",
          );
      }
    };
    void refresh();
    const interval = window.setInterval(() => void refresh(), 5000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);
  return { data, error, isDesktop: isDesktopShell() };
}
