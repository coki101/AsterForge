import { useEffect, useState, type Dispatch, type SetStateAction } from "react";

/** Persist AsterForge-only drafts and preferences in this browser profile. */
export function usePersistentState<T>(key: string, initialValue: T): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    if (typeof window === "undefined") return initialValue;
    try {
      const stored = window.localStorage.getItem(key);
      return stored === null ? initialValue : (JSON.parse(stored) as T);
    } catch { return initialValue; }
  });
  useEffect(() => {
    try { window.localStorage.setItem(key, JSON.stringify(value)); }
    catch { /* Quota/private-mode restrictions must not break the workspace. */ }
  }, [key, value]);
  return [value, setValue];
}
