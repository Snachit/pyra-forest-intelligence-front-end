/**
 * HUD primitives shared by the landing page and the dashboard.
 * Status chips make the source of every number visible:
 *   real     → computed from the CSV
 *   baseline → the regional historical median (not a model)
 *   pending  → needs the trained model; the backend is not connected yet
 *   live     → answered by the FastAPI model
 */
import type { ReactNode } from "react";

export type StatusKind = "real" | "baseline" | "pending" | "live" | "offline";

const STATUS_TEXT: Record<StatusKind, string> = {
  real: "Real data",
  baseline: "Baseline",
  pending: "Model pending",
  live: "Live model",
  offline: "API offline",
};

export function StatusChip({ kind, children }: { kind: StatusKind; children?: ReactNode }) {
  return (
    <span className={`chip chip-${kind}`}>
      <i aria-hidden="true" />
      {children ?? STATUS_TEXT[kind]}
    </span>
  );
}

type PanelProps = {
  title?: string;
  note?: ReactNode;
  status?: StatusKind;
  /** Instrument panels get corner brackets: use for the one or two key readouts per page. */
  instrument?: boolean;
  className?: string;
  actions?: ReactNode;
  children: ReactNode;
};

export function Panel({ title, note, status, instrument, className = "", actions, children }: PanelProps) {
  return (
    <section className={`panel ${instrument ? "panel-instrument" : ""} ${className}`}>
      {(title || status || actions) && (
        <header className="panel-head">
          <div>
            {title && <h2 className="panel-title">{title}</h2>}
            {note && <p className="panel-note">{note}</p>}
          </div>
          <div className="panel-actions">
            {actions}
            {status && <StatusChip kind={status} />}
          </div>
        </header>
      )}
      {children}
    </section>
  );
}

export function Stat({ value, label, detail }: { value: ReactNode; label: string; detail?: ReactNode }) {
  return (
    <div className="stat">
      <dt>{label}</dt>
      <dd>
        <span className="stat-value">{value}</span>
        {detail && <span className="stat-detail">{detail}</span>}
      </dd>
    </div>
  );
}

export function PageHeader({ title, lede, children }: { title: string; lede: ReactNode; children?: ReactNode }) {
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
        <p>{lede}</p>
      </div>
      {children && <div className="page-header-meta">{children}</div>}
    </header>
  );
}

export function Mark({ size = 22 }: { size?: number }) {
  // A burn perimeter: an irregular ring around an ignition point.
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className="mark">
      <path
        d="M12 2.8c3.2.2 5.3 1.8 6.9 4.1 1.5 2.2 2.6 4.3 1.9 7-.7 2.8-2.8 5.2-5.6 6.4-2.7 1.1-5.6.8-7.9-.8C5 17.9 3.3 15.6 3.2 12.8c-.1-2.9 1.1-5.4 3.2-7.4 1.7-1.6 3.4-2.7 5.6-2.6Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <circle cx="12" cy="12" r="2.6" fill="var(--ember)" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="wordmark">
      <Mark />
      <span>PYRA</span>
    </span>
  );
}
