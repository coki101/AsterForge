import { getWallets } from "@wallet-standard/app";
import {
  SolanaSignIn,
  SolanaSignMessage,
  type SolanaSignInFeature,
  type SolanaSignMessageFeature,
  type SolanaSignInInput,
} from "@solana/wallet-standard-features";
type Wallet = ReturnType<ReturnType<typeof getWallets>["get"]>[number];
type Account = Wallet["accounts"][number];
export function solanaWallets() {
  return getWallets()
    .get()
    .filter(
      (w) =>
        w.chains.some((c) => c.startsWith("solana:")) &&
        w.features["standard:connect"] &&
        w.features["standard:events"] &&
        (w.features[SolanaSignIn] || w.features[SolanaSignMessage]),
    )
    .sort(
      (a, b) => Number(b.name === "Phantom") - Number(a.name === "Phantom"),
    );
}
export function standardProvider(wallet: Wallet, preferred = "") {
  const f = wallet.features as Partial<
    SolanaSignInFeature & SolanaSignMessageFeature
  > & {
    "standard:connect": {
      connect(): Promise<{ accounts: readonly Account[] }>;
    };
    "standard:events": {
      on(
        event: "change",
        cb: (v: { accounts?: readonly Account[] }) => void,
      ): () => void;
    };
    "standard:disconnect"?: { disconnect(): Promise<void> };
  };
  const pick = (accounts: readonly Account[]) =>
    accounts.find(
      (a) =>
        (!preferred || a.address === preferred) &&
        a.chains.some((c) => c.startsWith("solana:")),
    );
  const account = () => pick(wallet.accounts);
  const stops = new Map<string, () => void>();
  return {
    get publicKey() {
      return account()?.address;
    },
    get isConnected() {
      return !!account();
    },
    async connect() {
      return {
        publicKey: pick((await f["standard:connect"].connect()).accounts)
          ?.address,
      };
    },
    async disconnect() {
      await f["standard:disconnect"]?.disconnect();
    },
    on(name: string, fn: (key?: string) => void) {
      let previous = account()?.address;
      stops.set(
        name,
        f["standard:events"].on("change", ({ accounts }) => {
          if (!accounts) return;
          const next = pick(accounts)?.address;
          if (previous === next) return;
          const event = !next
            ? "disconnect"
            : previous
              ? "accountChanged"
              : "connect";
          previous = next;
          if (name === event) fn(next);
        }),
      );
    },
    removeListener(name: string, _fn: unknown) {
      stops.get(name)?.();
      stops.delete(name);
    },
    async signMessage(message: Uint8Array, input?: SolanaSignInInput) {
      const a = account();
      if (!a) throw Error("Connect a Solana account");
      const native = f[SolanaSignIn];
      if (!(native && input) && !f[SolanaSignMessage])
        throw Error("Unsupported sign-in");
      const out =
        native && input
          ? (await native.signIn(input))[0]
          : (
              await f[SolanaSignMessage]!.signMessage({ account: a, message })
            )[0];
      if (
        !out ||
        ("account" in out && (out.account as Account).address !== a.address) ||
        out.signedMessage.length !== message.length ||
        !message.every((b, i) => out.signedMessage[i] === b)
      )
        throw Error("Challenge mismatch");
      return { signature: out.signature };
    },
  };
}
export function watchWallets(refresh: () => void) {
  const { on } = getWallets();
  const added = on("register", refresh),
    removed = on("unregister", refresh);
  return () => {
    added();
    removed();
  };
}
