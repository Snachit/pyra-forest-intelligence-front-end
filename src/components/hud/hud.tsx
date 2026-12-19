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

/**
 * The PYRA mark: one silhouette, half pine tree and half flame.
 * The stepped left edge is the forest; the curved right edge is the fire;
 * the inner spark is the ignition point the model reasons about.
 * Solid fills (no gradients) so it stays crisp at favicon size.
 */
export const MARK_PATHS = {
  pine: "M16 2 L9.5 10.5 H12.5 L6.5 18 H10 L4.5 25 H14 V30 H16 Z",
  flame: "M16 2 C18.2 5 19.4 9 18.6 13.4 C19.8 13 21.3 11.8 22 9 C23.5 12.8 27 15.5 27 20.5 C27 26 22.5 30 16 30 Z",
  spark: "M19.2 27.2 C21.9 27 23.4 24.9 23 22.4 C22.7 20.6 21.4 19.4 20.9 17.6 C20 19.6 18.6 21 18.4 23.2 C18.2 25.3 18.6 26.6 19.2 27.2 Z",
};

export function Mark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="mark">
      <path d={MARK_PATHS.pine} fill="var(--canopy)" />
      <path d={MARK_PATHS.flame} fill="var(--fire)" />
      <path d={MARK_PATHS.spark} fill="var(--spark)" />
    </svg>
  );
}

export function Wordmark({ withTagline = false }: { withTagline?: boolean }) {
  return (
    <span className="wordmark">
      <Mark />
      <span className="wordmark-text">
        <span className="wordmark-name">PYRA</span>
        {withTagline && <span className="wordmark-tagline">Forest Intelligence</span>}
      </span>
    </span>
  );
}
