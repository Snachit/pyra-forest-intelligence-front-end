/**
 * Small, dependency-free charts drawn with HTML/CSS so text stays crisp at any size.
 * Every chart carries an accessible summary (aria-label or a caption).
 */
import { formatHa, formatHaShort, formatInt, formatPct } from "@/lib/format";
import { heatColor, heatT } from "@/lib/heat";
import { MONTHS_SHORT, stats, type Region } from "@/lib/stats";

/* ---------- fires per year, with anomaly-season fires highlighted and the split underneath ---------- */

export function YearChart() {
  const max = Math.max(...stats.byYear.map((y) => y.events));
  const splitColor: Record<string, string> = { train: "split-train", validation: "split-val", test: "split-test" };
  return (
    <figure className="chart year-chart">
      <div className="bars" role="img" aria-label="Number of fires per year from 2001 to 2026, with fires in anomaly seasons highlighted">
        {stats.byYear.map((y) => {
          const anomalyEvents = Math.round(y.events * y.anomalyShare);
          return (
            <div className="bar-col" key={y.year} title={`${y.year}: ${formatInt(y.events)} fires, ${formatPct(y.anomalyShare)} in anomaly seasons, median ${formatHa(y.medianHa)}`}>
              <div className="bar-stack" style={{ height: `${(y.events / max) * 100}%` }}>
                <span className="bar-part bar-normal" style={{ flexGrow: y.events - anomalyEvents }} />
                <span className="bar-part bar-anomaly" style={{ flexGrow: anomalyEvents }} />
              </div>
            </div>
          );
        })}
      </div>
      <div className="year-axis" aria-hidden="true">
        {stats.byYear.map((y) => (
          <span key={y.year}>{y.year % 5 === 0 || y.year === 2001 || y.year === 2026 ? `’${String(y.year).slice(2)}` : ""}</span>
        ))}
      </div>
      <div className="split-track" aria-label="Chronological split">
        {stats.splits.map((s) => (
          <div key={s.name} className={`split-seg ${splitColor[s.name]}`} style={{ flexGrow: s.to - s.from + 1 }}>
            <strong>{s.label}</strong>
            <span>
              {s.from}–{s.to} · {formatInt(s.events)}
            </span>
          </div>
        ))}
      </div>
      <figcaption className="legend">
        <span>
          <i className="swatch bar-normal" /> Fires in ordinary seasons
        </span>
        <span>
          <i className="swatch bar-anomaly" /> Fires in flagged anomaly seasons
        </span>
      </figcaption>
    </figure>
  );
}

/* ---------- month profile ---------- */

export function MonthChart() {
  const max = Math.max(...stats.byMonth.map((m) => m.events));
  return (
    <figure className="chart month-chart">
      <div className="bars" role="img" aria-label="Number of fires recorded in each calendar month">
        {stats.byMonth.map((m) => (
          <div className="bar-col" key={m.month} title={`${MONTHS_SHORT[m.month - 1]}: ${formatInt(m.events)} fires${m.medianHa ? `, median ${formatHa(m.medianHa)}` : ""}`}>
            <span className="bar-value">{m.events ? formatInt(m.events) : "0"}</span>
            <div className="bar-stack" style={{ height: `${Math.max(1, (m.events / max) * 100)}%` }}>
              <span className="bar-part bar-month" style={{ flexGrow: 1 }} />
            </div>
          </div>
        ))}
      </div>
      <div className="month-axis" aria-hidden="true">
        {MONTHS_SHORT.map((m) => (
          <span key={m}>{m[0]}</span>
        ))}
      </div>
    </figure>
  );
}

/* ---------- target distribution: raw vs log ---------- */

export function RawHistogram() {
  const { bins, beyondLimit, limitHa } = stats.target.rawHistogram;
  const max = Math.max(...bins.map((b) => b.count));
  return (
    <figure className="chart hist">
      <div className="bars hist-bars" role="img" aria-label={`Burned area in hectares. ${formatInt(bins[0].count)} fires fall in the first bin; ${beyondLimit} fires lie beyond ${formatHaShort(limitHa)} hectares, up to ${formatHa(stats.target.max)}.`}>
        {bins.map((b) => (
          <div className="bar-col" key={b.from} title={`${formatHaShort(b.from)}–${formatHaShort(b.to)} ha: ${formatInt(b.count)} fires`}>
            <div className="bar-stack" style={{ height: `${Math.max(0.6, (b.count / max) * 100)}%` }}>
              <span className="bar-part bar-month" style={{ flexGrow: 1 }} />
            </div>
          </div>
        ))}
        <div className="hist-tail" title={`${beyondLimit} fires above ${formatHaShort(limitHa)} ha`}>
          +{formatInt(beyondLimit)} beyond, up to {formatHa(stats.target.max)}
        </div>
      </div>
      <div className="hist-axis" aria-hidden="true">
        <span>0</span>
        <span>{formatHaShort(limitHa / 2)} ha</span>
        <span>{formatHaShort(limitHa)} ha</span>
      </div>
    </figure>
  );
}

export function LogHistogram({ compact = false }: { compact?: boolean }) {
  const bins = stats.target.logHistogram.filter((b) => b.from >= 1);
  const max = Math.max(...bins.map((b) => b.count));
  return (
    <figure className={`chart hist ${compact ? "hist-compact" : ""}`}>
      <div className="bars hist-bars" role="img" aria-label="Distribution of log(1 + burned area): close to a bell curve, skew 0.12">
        {bins.map((b) => (
          <div className="bar-col" key={b.from} title={`log1p ${b.from}–${b.to} (≈ ${formatHa(Math.expm1(b.from))} to ${formatHa(Math.expm1(b.to))}): ${formatInt(b.count)} fires`}>
            <div className="bar-stack" style={{ height: `${Math.max(0.6, (b.count / max) * 100)}%` }}>
              <span className="bar-part bar-heat" style={{ flexGrow: 1, background: heatColor((b.from - 1) / 17) }} />
            </div>
          </div>
        ))}
      </div>
      {!compact && (
        <div className="hist-axis" aria-hidden="true">
          <span>{formatHa(Math.expm1(1))}</span>
          <span>{formatHa(Math.expm1(9))}</span>
          <span>{formatHa(Math.expm1(17))}</span>
        </div>
      )}
    </figure>
  );
}

/* ---------- region × month heat grid ---------- */

export function SeasonGrid() {
  // North to south, so the hemisphere flip in fire seasons is visible at a glance.
  const rows = [...stats.regions].sort((a, b) => b.latitude - a.latitude);
  const max = Math.max(...rows.flatMap((r) => r.monthCounts));
  const equatorIndex = rows.findIndex((r) => r.latitude < 0);
  return (
    <div className="season-grid" role="table" aria-label="Fires per region and month, regions ordered from north to south">
      <div className="season-row season-head" role="row">
        <span role="columnheader" className="season-name">
          Region
        </span>
        {MONTHS_SHORT.map((m) => (
          <span role="columnheader" key={m}>
            {m[0]}
          </span>
        ))}
      </div>
      {rows.map((r, i) => (
        <div key={r.id} className={`season-row ${i === equatorIndex ? "season-equator" : ""}`} role="row">
          <span role="rowheader" className="season-name" title={`${r.name}, ${r.country} (${r.latitude.toFixed(1)}°)`}>
            {r.name}
          </span>
          {r.monthCounts.map((count, m) => (
            <span
              role="cell"
              key={m}
              className="season-cell"
              title={`${r.name}, ${MONTHS_SHORT[m]}: ${count} fires`}
              style={count ? { background: heatColor(0.15 + 0.85 * (count / max)), opacity: 0.35 + 0.65 * (count / max) } : undefined}
            >
              <span className="sr-only">{count}</span>
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

/* ---------- a region's size distribution on a log scale ---------- */

const LOG_MIN = Math.log10(1);
const LOG_MAX = Math.log10(5e7);
const logPos = (ha: number) => ((Math.log10(Math.max(1, ha)) - LOG_MIN) / (LOG_MAX - LOG_MIN)) * 100;

export function SizeScale({ region, estimate }: { region: Region; estimate?: { median: number; interval?: [number, number] } }) {
  const { p10, p25, median, p75, p90 } = region.burnArea;
  const ticks = [10, 1e3, 1e5, 1e7];
  const t = heatT(median, 1, 5e7);
  return (
    <div className="size-scale" role="img" aria-label={`${region.name}: half of recorded fires burned between ${formatHa(p25)} and ${formatHa(p75)}, median ${formatHa(median)}.`}>
      <div className="size-track">
        <span className="size-whisker" style={{ left: `${logPos(p10)}%`, width: `${logPos(p90) - logPos(p10)}%` }} />
        <span className="size-box" style={{ left: `${logPos(p25)}%`, width: `${logPos(p75) - logPos(p25)}%` }} />
        <span className="size-median" style={{ left: `${logPos(median)}%`, background: heatColor(t) }} />
        {estimate?.interval && (
          <span className="size-estimate-band" style={{ left: `${logPos(estimate.interval[0])}%`, width: `${logPos(estimate.interval[1]) - logPos(estimate.interval[0])}%` }} />
        )}
        {estimate && <span className="size-estimate" style={{ left: `${logPos(estimate.median)}%` }} />}
      </div>
      <div className="size-ticks" aria-hidden="true">
        {ticks.map((tick) => (
          <span key={tick} style={{ left: `${logPos(tick)}%` }}>
            {formatHaShort(tick)} ha
          </span>
        ))}
      </div>
    </div>
  );
}
