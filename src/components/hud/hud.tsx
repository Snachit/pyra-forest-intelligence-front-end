/**
 * HUD primitives shared by the landing page and the dashboard.
 * Status chips make the source of every number visible:
 *   real     → computed from the CSV
 *   baseline → the regional historical median (not a model)
 *   pending  → needs the trained model; the backend is not connected yet
 *   live     → answered by the FastAPI model
 */
import type { CSSProperties, ReactNode } from "react";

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
 * The PYRA mark: a pine whose top tier is a flame, inside a tilted orbit.
 * The orbit is the globe the dashboard is built around; it passes behind the
 * tree and in front of the trunk. The amber dash on the front arc is a
 * satellite. Solid fills so it stays crisp at favicon size.
 *
 * Layers, back to front: back orbit · tree (with a dark cut-out edge) · front arc · spark.
 * Hover animation (CSS, see .mark in globals.css): the spark sweeps the orbit,
 * the flame flickers and three embers rise.
 */
export const MARK = {
  orbit: { cx: 16, cy: 22.5, rx: 13.8, ry: 3.6, rotate: -10 },
  /** Lower half of the orbit, drawn over the trunk. */
  frontArc: "M2.41 24.9 A13.8 3.6 -10 0 0 29.59 20.1",
  tiers: ["M16 8.6 Q18.6 12.6 21.8 15.6 H10.2 Q13.4 12.6 16 8.6 Z", "M16 11.8 Q19.6 17.2 24 21.4 H8 Q12.4 17.2 16 11.8 Z"],
  trunk: "M14.8 21 H17.2 V28.6 H14.8 Z",
  flame:
    "M16 1.6 C17.7 4.3 20.7 6.1 20.7 9.6 C20.7 12.3 18.6 13.7 16 13.7 C13.4 13.7 11.3 12.3 11.3 9.6 C11.3 7.6 12.6 6.5 13.5 5.4 C13.7 6.8 14.3 7.5 15.1 7.8 C14.7 5.6 15.1 3.5 16 1.6 Z",
  core: "M16 7.6 C17.1 8.9 18.1 9.7 18.1 11 C18.1 12.3 17.2 13 16 13 C14.8 13 13.9 12.3 13.9 11 C13.9 9.9 15.1 9 16 7.6 Z",
  /** Places the flame on the top tier (kept on an inner group so CSS can animate the outer one). */
  flameFit: "translate(16 11.6) scale(0.72 0.8) translate(-16 -13.7)",
};

export function Mark({ size = 30 }: { size?: number }) {
  const { cx, cy, rx, ry, rotate } = MARK.orbit;
  const cut = "var(--mark-cut, var(--void))";
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="mark" overflow="visible">
      <ellipse className="mark-orbit" cx={cx} cy={cy} rx={rx} ry={ry} transform={`rotate(${rotate} ${cx} ${cy})`} fill="none" stroke="var(--canopy)" strokeWidth="1.15" />
      <g className="mark-tree" stroke={cut} strokeWidth="1.5" paintOrder="stroke" strokeLinejoin="round">
        {MARK.tiers.map((d) => (
          <path key={d} d={d} fill="var(--canopy)" />
        ))}
        <path d={MARK.trunk} fill="var(--moss)" />
      </g>
      <path d={MARK.frontArc} fill="none" stroke={cut} strokeWidth="2.8" strokeLinecap="round" />
      <path className="mark-front" d={MARK.frontArc} fill="none" stroke="var(--canopy)" strokeWidth="1.15" strokeLinecap="round" />
      <g className="mark-flame">
        <g transform={MARK.flameFit}>
          <path d={MARK.flame} fill="var(--fire)" stroke={cut} strokeWidth="1.8" paintOrder="stroke" strokeLinejoin="round" />
          <path className="mark-core" d={MARK.core} fill="var(--spark)" />
        </g>
      </g>
      <g className="mark-embers" fill="var(--spark)">
        <circle cx="14.6" cy="4.2" r="0.85" />
        <circle cx="17.4" cy="3.4" r="0.7" />
        <circle cx="16" cy="2.4" r="0.55" />
      </g>
      <path className="mark-spark" d={MARK.frontArc} pathLength={100} fill="none" stroke="var(--spark)" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

const LETTERS = ["P", "Y", "R", "A"];

export function Wordmark({ withTagline = false }: { withTagline?: boolean }) {
  return (
    <span className="wordmark">
      <Mark />
      <span className="wordmark-text">
        <span className="wordmark-name" aria-label="PYRA">
          {LETTERS.map((letter, i) => (
            <span key={letter} aria-hidden="true" style={{ "--i": i } as CSSProperties}>
              {letter}
            </span>
          ))}
        </span>
        {withTagline && <span className="wordmark-tagline">Forest Intelligence</span>}
      </span>
    </span>
  );
}
