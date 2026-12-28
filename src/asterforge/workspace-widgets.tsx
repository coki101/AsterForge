import { copyText } from "#/asterforge/messages";
import { ModuleArt, type ModuleArtwork } from "./artwork";
import type { CSSProperties, ReactNode } from "react";

export function AFDemoTag({
  children = "DEMO DATA",
}: {
  children?: ReactNode;
}) {
  return <span className="af-ws-demo">{children}</span>;
}
export function AFPageTitle({
  eyebrow,
  title,
  description,
  actions,
  module,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
  module?: ModuleArtwork;
}) {
  return (
    <div className="af-ws-page-title">
      <div className="af-ws-title-copy">
        <p className="af-eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {module && (
        <ModuleArt
          variant="illustration"
          className="af-title-art"
          module={module}
        />
      )}{" "}
      {actions && <div className="af-ws-page-actions">{actions}</div>}
    </div>
  );
}
export function AFPanel({
  title,
  description,
  action,
  children,
  className = "",
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={"af-ws-panel " + className}>
      <div className="af-ws-panel-head">
        <div>
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
export function AFStat({
  label,
  value,
  detail,
  icon,
  tone = "violet",
}: {
  label: string;
  value: string;
  detail: string;
  icon: ReactNode;
  tone?: "violet" | "blue" | "green" | "amber";
}) {
  return (
    <article className={"af-ws-stat af-ws-stat--" + tone}>
      <div className="af-ws-stat-top">
        <span>{label}</span>
        <i
          className="af-icon-well af-icon-well--stat"
          data-af-icon="true"
          aria-hidden="true"
        >
          {icon}
        </i>
      </div>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
  );
}
export function AFEmpty({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="af-ws-empty">
      <span
        className="af-icon-well af-icon-well--empty"
        data-af-icon="true"
        aria-hidden="true"
      >
        {icon}
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}
export function AFStatus({
  tone = "neutral",
  children,
}: {
  tone?: "success" | "warning" | "danger" | "info" | "neutral";
  children: ReactNode;
}) {
  return (
    <span className={"af-ws-status af-ws-status--" + tone}>
      <i />
      {children}
    </span>
  );
}
export function AFActionButton({
  children,
  onClick,
  variant = "secondary",
  disabled = false,
  type = "button",
  label,
}: {
  children: ReactNode;
  label?: string;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "danger" | "quiet";
  disabled?: boolean;
  type?: "button" | "submit";
}) {
  return (
    <button
      type={type}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={"af-ws-button af-ws-button--" + variant}
    >
      {children}
    </button>
  );
}
export function AFField({
  label,
  children,
  help,
}: {
  label: string;
  children: ReactNode;
  help?: string;
}) {
  return (
    <label className="af-ws-field">
      <span>{label}</span>
      {children}
      {help && <small>{help}</small>}
    </label>
  );
}
export function AFLineChart({
  title = "Activity over time",
  subtitle = "Recorded activity",
  points,
  labels = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"],
}: {
  title?: string;
  subtitle?: string;
  points: number[];
  labels?: string[];
}) {
  const width = 620,
    height = 190,
    padX = 18,
    padY = 18,
    max = Math.max(...points, 1),
    min = Math.min(...points, 0),
    range = max - min || 1;
  const coords = points.map((v, i) => ({
    x: padX + (i * (width - padX * 2)) / Math.max(points.length - 1, 1),
    y: height - padY - ((v - min) / range) * (height - padY * 2),
  }));
  const path = coords
    .map((p, i) => (i ? "L" : "M") + p.x.toFixed(1) + " " + p.y.toFixed(1))
    .join(" ");
  const area =
    path +
    " L " +
    coords[coords.length - 1].x +
    " " +
    (height - padY) +
    " L " +
    coords[0].x +
    " " +
    (height - padY) +
    " Z";
  return (
    <div className="af-ws-chart">
      <div className="af-ws-chart-title">
        <div>
          <b>{title}</b>
          <small>{subtitle}</small>
        </div>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={title + " chart"}
      >
        <defs>
          <linearGradient id="af-ws-line-fill" x1="0" x2="0" y1="0" y2="1">
            <stop
              offset="0"
              stopColor="var(--plot-gradient)"
              stopOpacity=".25"
            />
            <stop offset="1" stopColor="var(--plot-gradient)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75, 1].map((n) => (
          <line
            key={n}
            x1={padX}
            x2={width - padX}
            y1={height - padY - n * (height - padY * 2)}
            y2={height - padY - n * (height - padY * 2)}
            stroke="var(--plot-grid)"
            strokeDasharray="3 5"
          />
        ))}
        <path d={area} fill="url(#af-ws-line-fill)" />
        <path
          d={path}
          fill="none"
          stroke="var(--plot-line)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {coords.map((p, i) => (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r="3"
            fill="var(--plot-dot)"
            stroke="var(--plot-edge)"
            strokeWidth="1.5"
          >
            <title>
              {labels[i]}: {points[i]}
            </title>
          </circle>
        ))}
      </svg>
      <div className="af-ws-chart-labels">
        {labels
          .filter(
            (_, i) =>
              labels.length <= 8 || i % 5 === 0 || i === labels.length - 1,
          )
          .map((l) => (
            <span key={l}>{l}</span>
          ))}
      </div>
    </div>
  );
}
export function AFBarChart({
  title,
  subtitle = "Saved records",
  items,
}: {
  title: string;
  subtitle?: string;
  items: { label: string; value: number; color?: string }[];
}) {
  const max = Math.max(...items.map((x) => x.value), 1);
  return (
    <div className="af-ws-chart">
      <div className="af-ws-chart-title">
        <div>
          <b>{title}</b>
          <small>{subtitle}</small>
        </div>
      </div>
      <div className="af-ws-bars">
        {!items.length && <p>{copyText.noRecordsAvailable}</p>}
        {items.map((item) => (
          <div className="af-ws-bar-row" key={item.label}>
            <span>{item.label}</span>
            <div>
              <i
                style={
                  {
                    "--extent": (item.value / max) * 100 + "%",
                    "--series": item.color || "var(--plot-line)",
                  } as CSSProperties
                }
              />
            </div>
            <b>{item.value}</b>
          </div>
        ))}
      </div>
    </div>
  );
}
export function AFDonutChart({
  title,
  subtitle = "Saved records",
  items,
}: {
  title: string;
  subtitle?: string;
  items: { label: string; value: number; color: string }[];
}) {
  const total = items.reduce((sum, item) => sum + item.value, 0),
    denominator = total || 1,
    circumference = 2 * Math.PI * 42;
  let offset = 0;
  return (
    <div className="af-ws-chart">
      <div className="af-ws-chart-title">
        <div>
          <b>{title}</b>
          <small>{subtitle}</small>
        </div>
      </div>
      <div className="af-ws-donut-layout">
        <div className="af-ws-donut">
          <svg viewBox="0 0 110 110" role="img" aria-label={title + " chart"}>
            <circle
              cx="55"
              cy="55"
              r="42"
              stroke="var(--plot-grid)"
              strokeWidth="12"
              fill="none"
            />
            {items.map((item) => {
              const length = (item.value / denominator) * circumference,
                style = {
                  strokeDasharray: `${length} ${circumference - length}`,
                  strokeDashoffset: -offset,
                };
              offset += length;
              return (
                <circle
                  key={item.label}
                  cx="55"
                  cy="55"
                  r="42"
                  fill="none"
                  stroke={item.color}
                  strokeWidth="12"
                  transform="rotate(-90 55 55)"
                  strokeDasharray={style.strokeDasharray}
                  strokeDashoffset={style.strokeDashoffset}
                />
              );
            })}
          </svg>
          <div>
            <b>{total}</b>
            <small>{copyText.records}</small>
          </div>
        </div>
        <div className="af-ws-legend">
          {items.map((item) => (
            <div key={item.label}>
              <i style={{ "--series": item.color } as CSSProperties} />
              <span>{item.label}</span>
              <b>{Math.round((item.value / denominator) * 100)}%</b>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
export function AFProgress({
  label,
  value,
  detail,
  color = "#8b5cf6",
}: {
  label: string;
  value: number | null;
  detail: string;
  color?: string;
}) {
  return (
    <div className="af-ws-progress">
      <div>
        <b>{label}</b>
        <span>{detail}</span>
      </div>
      <div className="af-ws-progress-track">
        <i
          style={
            {
              "--extent":
                (value === null ? 0 : Math.min(100, Math.max(0, value))) + "%",
              "--series": color,
            } as CSSProperties
          }
        />
      </div>
    </div>
  );
}
