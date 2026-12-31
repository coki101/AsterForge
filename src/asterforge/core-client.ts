import type { SolanaSignInInput } from "@solana/wallet-standard-features";
import { useSyncExternalStore } from "react";
const root =
  (import.meta.env.VITE_API_ORIGIN || "").replace(/\/$/, "") + "/api/v1/";
export type User = {
  id: string;
  device: string;
  wallet: string;
  roles: string[];
  profile: { displayName?: string };
  preferences: { motion?: boolean };
};
export type CoreEvent = {
  id: string;
  type: string;
  data: {
    run?: string;
    delta?: string;
    task?: string;
    offset?: number;
    attempt?: string;
  };
};
let current: User | null = null,
  epoch = 0;
const listeners = new Set<() => void>();
function publish(user: User | null) {
  current = user;
  listeners.forEach((fn) => fn());
}
export const hasSession = () => current !== null;
export function useSession() {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    () => current,
    () => null,
  );
}
export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
  key?: string,
): Promise<T> {
  const version = epoch;
  const response = await fetch(root + path, {
    method,
    credentials: "include",
    headers: {
      ...(current ? { "X-Aster-User": current.id } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(key ? { "Idempotency-Key": key } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(path.startsWith("security/") || path==="trading/testnet" ? 95000 : 20000),
  });
  if (version !== epoch) throw Error("Session changed");
  if (response.status === 401) {
    publish(null);
    throw Error("Sign in with Phantom");
  }
  if (!response.headers.get("content-type")?.includes("application/json"))
    throw Error("Aster Core is unavailable");
  const result = await response.json();
  if (!response.ok) throw Error(result.error || "Request failed");
  return result;
}
let changes = Promise.resolve();
function serialize(fn: () => Promise<void>) {
  const next = changes.then(fn);
  changes = next.catch(() => {});
  return next;
}
export function restore(wallet?: string) {
  return serialize(async () => {
    const user = await api<User>("auth/session");
    if (wallet && user.wallet !== wallet) {
      publish(null);
      await api("auth/logout", "POST");
      return;
    }
    publish(user);
  });
}
export function logout() {
  epoch++;
  publish(null);
  return serialize(async () => {
    try {
      await api("auth/logout", "POST");
    } finally {
      publish(null);
    }
  });
}
export function signIn(
  wallet: string,
  sign: (
    b: Uint8Array,
    input: SolanaSignInInput,
  ) => Promise<{ signature: Uint8Array }>,
  active: () => boolean,
) {
  const version = ++epoch;
  publish(null);
  return serialize(async () => {
    const ch = await api<{
      id: string;
      message: string;
      input: SolanaSignInInput;
    }>("auth/challenge", "POST", { wallet });
    const { signature } = await sign(
      new TextEncoder().encode(ch.message),
      ch.input,
    );
    if (!active() || version !== epoch) throw Error("Wallet changed");
    const user = await api<User>("auth/verify", "POST", {
      id: ch.id,
      signature: btoa(String.fromCharCode(...signature)),
    });
    if (!active() || version !== epoch || wallet !== user.wallet) {
      await api("auth/logout", "POST");
      throw Error("Wallet changed");
    }
    publish(user);
  });
}
export function subscribe(owner: string, receive: (event: CoreEvent) => void) {
  let cursor = sessionStorage.getItem("aster-cursor:" + owner) || "0",
    closed = false,
    polling = false;
  const accept = (event: CoreEvent) => {
    if (closed || current?.id !== owner || BigInt(event.id) <= BigInt(cursor))
      return;
    cursor = event.id;
    sessionStorage.setItem("aster-cursor:" + owner, cursor);
    receive(event);
  };
  const poll = async () => {
    if (closed || polling) return;
    polling = true;
    try {
      const user = await api<User>("auth/session");
      if (user.id !== owner) {
        publish(null);
        return;
      }
      for (const event of await api<CoreEvent[]>("events?after=" + cursor))
        accept(event);
    } catch {
      /* Retry transient outages. */
    } finally {
      polling = false;
    }
  };
  let stream: EventSource | undefined;
  if (typeof EventSource !== "undefined") {
    stream = new EventSource(
      root + "events/stream?owner=" + owner + "&after=" + cursor,
      { withCredentials: true },
    );
    stream.onmessage = (e) => accept(JSON.parse(e.data));
    stream.onerror = () => void poll();
  }
  const timer = setInterval(() => {
    if (stream?.readyState !== 1) void poll();
  }, 6000);
  return () => {
    closed = true;
    stream?.close();
    clearInterval(timer);
  };
}
