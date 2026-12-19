"use client";

/**
 * The leak scanner: the 39 real columns of the dataset, each labelled with the
 * role the feature policy gives it. When the section is revealed, a scan line
 * sweeps across the grid and each chip takes its colour as the line passes
 * (CSS, using --col for the delay). Hovering a chip or a legend entry explains it.
 */
import { useState, type CSSProperties } from "react";
import { columns, ROLE_INFO, roleCounts, type ColumnRole, type DatasetColumn } from "@/data/columns";

const COLS = 3;
const ROLES = (Object.keys(ROLE_INFO) as ColumnRole[]).sort((a, b) => ROLE_INFO[a].order - ROLE_INFO[b].order);

export function LeakScanner() {
  const [active, setActive] = useState<DatasetColumn | null>(null);
  const [role, setRole] = useState<ColumnRole | null>(null);
  const focus = active?.role ?? role;

  return (
    <div className="leak">
      <ul className="leak-legend" aria-label="Column roles">
        {ROLES.map((r) => (
          <li key={r}>
            <button
              type="button"
              className={`leak-key leak-${r}${focus === r ? " is-on" : ""}`}
              onMouseEnter={() => setRole(r)}
              onMouseLeave={() => setRole(null)}
              onFocus={() => setRole(r)}
              onBlur={() => setRole(null)}
            >
              <span className="leak-count">{roleCounts[r]}</span>
              <span>{ROLE_INFO[r].label}</span>
            </button>
          </li>
        ))}
      </ul>

      <div className="leak-board">
        <div className="leak-scanline" aria-hidden="true" />
        <ul className={focus ? "leak-grid has-focus" : "leak-grid"} aria-label="The 39 columns of the dataset">
          {columns.map((c, i) => (
            <li key={c.name} style={{ "--col": i % COLS } as CSSProperties}>
              <button
                type="button"
                className={`leak-chip leak-${c.role}${focus === c.role ? " is-on" : ""}${active?.name === c.name ? " is-active" : ""}`}
                onMouseEnter={() => setActive(c)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(c)}
                onBlur={() => setActive(null)}
                aria-describedby="leak-caption"
              >
                {c.name}
              </button>
            </li>
          ))}
        </ul>
        <p className="leak-caption" id="leak-caption" aria-live="polite">
          {active ? (
            <>
              <code>{active.name}</code>
              <span className={`leak-tag leak-${active.role}`}>{ROLE_INFO[active.role].label}</span>
              <span>{active.reason}</span>
            </>
          ) : (
            <span>Point at a column to see why it has this role.</span>
          )}
        </p>
      </div>
    </div>
  );
}
