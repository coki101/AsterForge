import { copyText } from "#/asterforge/messages";
import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from "react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

interface AFButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
  loading?: boolean;
}

function cx(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

export function AsterForgeSymbol({
  size = 36,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <img
      src="/asterforge/studio/mark.svg"
      alt=""
      aria-hidden="true"
      className={className}
      width={size}
      height={size}
      draggable={false}
    />
  );
}

export function AsterForgeBrand({
  tone = "light",
  compact = false,
  className,
}: {
  tone?: "light" | "dark";
  compact?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cx(
        "af-brand",
        "af-brand--" + tone,
        compact && "af-brand--compact",
        className,
      )}
    >
      <AsterForgeSymbol size={compact ? 30 : 34} className="af-brand__symbol" />
      {!compact && (
        <span className="af-brand__wordmark">
          {copyText.aster}
          <span>{copyText.forge}</span>
        </span>
      )}
    </span>
  );
}

export function AFButton({
  variant = "primary",
  size = "md",
  leadingIcon,
  trailingIcon,
  loading = false,
  className,
  children,
  disabled,
  type = "button",
  ...props
}: AFButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        "af-button",
        "af-button--" + variant,
        "af-button--" + size,
        className,
      )}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? (
        <span className="af-button__spinner" aria-hidden="true" />
      ) : (
        leadingIcon
      )}
      <span>{children}</span>
      {!loading && trailingIcon}
    </button>
  );
}

export function AFCard({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <section className={cx("af-card", className)}>{children}</section>;
}

export function AFStatusPill({
  tone = "neutral",
  pulse = false,
  children,
}: {
  tone?: "success" | "info" | "warning" | "danger" | "neutral" | "violet";
  pulse?: boolean;
  children: ReactNode;
}) {
  return (
    <span className={cx("af-status", "af-status--" + tone)}>
      <span
        className={cx("af-status__dot", pulse && "af-status__dot--pulse")}
        aria-hidden="true"
      />
      {children}
    </span>
  );
}

export function AFMetricCard({
  label,
  value,
  delta,
  icon,
  accent = "violet",
  chart = true,
}: {
  label: string;
  value: string;
  delta?: string;
  icon: ReactNode;
  accent?: "violet" | "blue" | "green" | "amber";
  chart?: boolean;
}) {
  const style = {
    "--af-metric-accent": "var(--af-" + accent + ")",
  } as CSSProperties;
  return (
    <div className="af-metric-card" style={style}>
      <div className="af-metric-card__top">
        <span>{label}</span>
        <span
          className="af-metric-card__icon af-icon-well af-icon-well--metric"
          data-af-icon="true"
          aria-hidden="true"
        >
          {icon}
        </span>
      </div>
      <div className="af-metric-card__value-row">
        <strong>{value}</strong>
        {delta && <span className="af-metric-card__delta">{delta}</span>}
      </div>
      {chart && (
        <svg
          className="af-sparkline"
          viewBox="0 0 180 34"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M1 27 C18 26 20 21 34 23 S55 30 68 20 S88 25 103 15 S126 20 139 11 S162 15 179 3" />
        </svg>
      )}
    </div>
  );
}

export function AFSectionHeader({
  eyebrow,
  title,
  description,
  action,
  className,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("af-section-heading", className)}>
      <div>
        <p className="af-eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
        {description && (
          <p className="af-section-heading__description">{description}</p>
        )}
      </div>
      {action && <div className="af-section-heading__action">{action}</div>}
    </div>
  );
}

export function AFIconTile({
  icon,
  label,
  active = false,
}: {
  icon: ReactNode;
  label: string;
  active?: boolean;
}) {
  return (
    <span className={cx("af-icon-tile", active && "af-icon-tile--active")}>
      <span
        className="af-icon-well af-icon-well--tile"
        data-af-icon="true"
        aria-hidden="true"
      >
        {icon}
      </span>
      <small>{label}</small>
    </span>
  );
}

export function AFEmptyState({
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
    <div className="af-empty-state">
      <span
        className="af-empty-state__icon af-icon-well af-icon-well--empty"
        data-af-icon="true"
        aria-hidden="true"
      >
        {icon}
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
      {action && <div className="af-empty-state__action">{action}</div>}
    </div>
  );
}

export function AFFeedback({
  tone = "info",
  title,
  children,
}: {
  tone?: "success" | "info" | "warning" | "danger";
  title?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={"af-feedback af-feedback--" + tone}
      role={tone === "danger" ? "alert" : "status"}
    >
      {title && <strong>{title}</strong>}
      <span>{children}</span>
    </div>
  );
}
