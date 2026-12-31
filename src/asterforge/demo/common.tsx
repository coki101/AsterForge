import { testnetSlot } from "./sol";
import { labels } from "#/asterforge/demo/labels";
import { useState, useEffect, useRef, type ReactNode } from "react";
import { Link } from "react-router";
import { X } from "../icons";
import { project } from "./data";
import type { Agent } from "./schema";
import "@fontsource-variable/geist/index.css";
import "@fontsource-variable/geist-mono/index.css";
import "./demo.css";

export function Brand() {
  return (
    <Link className="df-brand" to="/">
      <img src="/favicon.svg" alt="" width="36" height="36" />
      {project.name}
    </Link>
  );
}
export function Badge() {
  const [slot, set] = useState<number>();
  useEffect(() => {
    let mounted = true;
    const load = () => {
      if (!document.hidden)
        void testnetSlot()
          .then((v) => {
            if (mounted) set(v);
          })
          .catch(() => {
            if (mounted) set(0);
          });
    };
    load();
    const timer = setInterval(load, 60000);
    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, []);
  return (
    <span
      className="df-badge"
      data-status={slot === 0 ? "down" : slot ? "online" : "checking"}
      title={
        slot === undefined
          ? labels.rpcWait
          : slot
            ? labels.slotPrefix + slot
            : labels.rpcDown
      }
    >
      {labels.simulationMode}
      <small>{labels.localOnly}</small>
    </span>
  );
}
export function Portrait({ avatar }: { avatar: string }) {
  if (["GENESIS", "SENTINEL", "NEXUS", "HELIOS", "PROMETHEUS"].includes(avatar))
    return (
      <img
        className="df-face"
        alt=""
        width="480"
        height="480"
        src={"/asterforge/agents/" + avatar + ".webp"}
      />
    );
  const base = "/asterforge/demo/" + avatar;
  return (
    <img
      className="df-face"
      alt=""
      width="480"
      height="480"
      src={base + ".webp"}
      srcSet={
        base +
        "-240.webp 240w, " +
        base +
        ".webp 480w, " +
        base +
        "-large.webp 960w"
      }
      sizes="(max-width:760px) 140px, 12vw"
    />
  );
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog className="df-modal" ref={ref} onCancel={close} aria-label={title}>
      <div className="df-row">
        <h2>{title}</h2>
        <button aria-label={labels.close} onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Spark({
  values,
  bars = false,
}: {
  values: number[];
  bars?: boolean;
}) {
  const low = Math.min(...values),
    high = Math.max(...values);
  const data = Array.from(
    { length: 32 },
    (_, i) =>
      6 +
      (((values[Math.floor((i * values.length) / 32)] ?? 0) - low) * 28) /
        (high - low || 1),
  );
  if (!values.length) return <svg className="df-spark" aria-hidden />;
  return (
    <svg
      className="df-spark"
      viewBox="0 0 124 40"
      preserveAspectRatio="none"
      aria-hidden
    >
      {bars ? (
        data.map((v, i) => (
          <rect
            key={i}
            x={i * 4}
            y={40 - v}
            width="2.6"
            height={v}
            fill="currentColor"
          />
        ))
      ) : (
        <polyline
          points={data.map((v, i) => [i * 4, 40 - v].join(",")).join(" ")}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}
export function Mini({ agent, open }: { agent: Agent; open: () => void }) {
  return (
    <button className="df-mini" data-role={agent.role} onClick={open}>
      <Portrait avatar={agent.avatar} />
      <span>
        <b>{agent.name}</b>
        <small>AI {agent.role}</small>
        <small>{agent.status === "Active" ? agent.task : agent.status}</small>
      </span>
      <Spark values={agent.history} />
    </button>
  );
}
