import { phantom, watchWallets } from "../standard-wallet";
import { restore, logout, signIn, useSession } from "../core-client";
import { useEffect, useState } from "react";
import { PiWallet } from "react-icons/pi";
import { Modal } from "./common";
import { validAddress } from "./data";
import { testnetBalance } from "./sol";
import { labels } from "./labels";

type Key = { toString(): string };
type Provider = {
  isPhantom: boolean;
  isConnected: boolean;
  publicKey?: Key;
  connect(): Promise<{ publicKey: Key }>;
  signMessage(data: Uint8Array): Promise<{ signature: Uint8Array }>;
  disconnect(): Promise<void>;
  on(name: string, fn: (key?: Key) => void): void;
  removeListener(name: string, fn: (key?: Key) => void): void;
};
function injected() {
  const standard = phantom();
  if (standard) return standard;
  const host = window as Window & {
    phantom?: { solana?: Provider };
    solana?: Provider;
  };
  const provider = host.phantom?.solana ?? host.solana;
  return provider?.isPhantom ? provider : undefined;
}
const readKey = (key?: Key) => {
  const value = key?.toString() ?? "";
  return validAddress(value) ? value : "";
};
export function WalletButton() {
  const user = useSession();
  const [revision, refresh] = useState(0);
  useEffect(() => watchWallets(() => refresh((n) => n + 1)), []);
  const [address, set] = useState(""),
    [open, show] = useState(false),
    [busy, wait] = useState(false),
    [status, tell] = useState(""),
    [missing, install] = useState(false),
    [balance, display] = useState({ key: "", text: "" });
  useEffect(() => {
    const provider = injected();
    void restore(readKey(provider?.publicKey)).catch(() => {});
    if (!provider) return undefined;
    const update = (key?: Key) => {
      set(readKey(key));
      tell("");
    };
    const changed = (key?: Key) => {
      update(key);
      void logout().catch(() =>
        tell("Session revocation unavailable. Retry sign out."),
      );
    };
    const clear = () => changed();
    if (provider.isConnected) update(provider.publicKey);
    provider.on("accountChanged", changed);
    provider.on("connect", update);
    provider.on("disconnect", clear);
    return () => {
      provider.removeListener("accountChanged", changed);
      provider.removeListener("connect", update);
      provider.removeListener("disconnect", clear);
    };
  }, [revision]);
  useEffect(() => {
    if (!address || !open) return undefined;
    let disposed = false;
    const refresh = async () => {
      try {
        const n = await testnetBalance(address);
        if (!disposed)
          display({
            key: address,
            text:
              n.toLocaleString("en-US", { maximumFractionDigits: 9 }) + " SOL",
          });
      } catch {
        if (!disposed) display({ key: address, text: labels.noBalance });
      }
    };
    void refresh();
    const timer = setInterval(refresh, 30000);
    return () => {
      disposed = true;
      clearInterval(timer);
    };
  }, [address, open]);
  async function authenticate(key: string) {
    const provider = injected();
    if (!provider) return;
    wait(true);
    try {
      await signIn(
        key,
        (b, input) => provider.signMessage(b, input),
        () => readKey(provider.publicKey) === key,
      );
      tell("Signed in to Aster Core");
    } catch {
      tell("Wallet connected. Sign-in unavailable or declined.");
    } finally {
      wait(false);
    }
  }
  async function connect() {
    const provider = injected();
    show(true);
    tell("");
    install(!provider);
    if (!provider || address) return;
    wait(true);
    try {
      const key = readKey((await provider.connect()).publicKey);
      if (!key) throw Error();
      set(key);
      await authenticate(key);
    } catch {
      tell(labels.walletRejected);
    } finally {
      wait(false);
    }
  }
  async function disconnect() {
    wait(true);
    try {
      if (user) await logout();
      await injected()?.disconnect();
      set("");
      display({ key: "", text: "" });
      tell("");
      show(false);
    } catch {
      tell(labels.disconnectError);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <button
        className="df-wallet"
        aria-label={address ? labels.manageWallet : labels.connectWallet}
        disabled={busy}
        onClick={connect}
      >
        <PiWallet />
        <span>
          {address
            ? address.slice(0, 4) + "…" + address.slice(-4)
            : labels.connectWallet}
        </span>
      </button>
      {open && (
        <Modal title={labels.walletTitle} close={() => show(false)}>
          <p>{labels.walletHelp}</p>
          {address ? (
            <>
              <code className="df-key">{address}</code>
              {user?.wallet === address ? (
                <p>Signed in to Aster Core</p>
              ) : (
                <button
                  className="df-outline"
                  disabled={busy}
                  onClick={() => authenticate(address)}
                >
                  Sign in with Phantom
                </button>
              )}
              <h3>
                {balance.key === address ? balance.text : labels.loadingBalance}
              </h3>
              <button
                className="df-outline"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(address);
                    tell(labels.copiedKey);
                  } catch {
                    tell(labels.selectAddress);
                  }
                }}
              >
                {labels.copyAddress}
              </button>
              <a
                href={
                  "https://explorer.solana.com/address/" +
                  address +
                  "?cluster=testnet"
                }
                target="_blank"
                rel="noreferrer"
              >
                {labels.viewWallet}
              </a>
              <button
                className="df-primary"
                disabled={busy}
                onClick={disconnect}
              >
                {labels.disconnectWallet}
              </button>
            </>
          ) : missing ? (
            <>
              <p>{labels.installHint}</p>
              <a
                className="df-primary"
                href="https://phantom.com/download"
                target="_blank"
                rel="noreferrer"
              >
                {labels.getWallet}
              </a>
              <a
                href={
                  "https://phantom.app/ul/browse/" +
                  encodeURIComponent(window.location.href) +
                  "?ref=" +
                  encodeURIComponent(window.location.origin)
                }
              >
                {labels.openPhantom}
              </a>
            </>
          ) : (
            <button className="df-primary" onClick={connect} disabled={busy}>
              {busy ? labels.approveWallet : labels.connectWallet}
            </button>
          )}
          {status && <p role="status">{status}</p>}
        </Modal>
      )}
    </>
  );
}
