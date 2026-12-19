"use client";

/**
 * Why PYRA models log(1 + area): one histogram of burned area with a Raw / Log
 * switch. Both views have 33 bars, so switching morphs each bar into its
 * counterpart (CSS height transition) while the skew number counts between the
 * two values. The first time the panel scrolls into view it plays Raw → Log
 * once, unless the visitor has already chosen a view.
 *
 * Beside it, two compact audit facts with their own small visuals. All numbers
 * come from src/data/dataset-stats.json (scripts/build-dataset-stats.mjs).
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { formatHa, formatInt, formatPct } from "@/lib/format";
import { heatColor } from "@/lib/heat";
import { MONTHS_SHORT, stats } from "@/lib/stats";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";

type View = "raw" | "log";

const { target, severityRule, year2026ByMonth, fileWrittenDate } = stats;
const rawBins = target.rawFine.bins;
const logBins = target.logHistogram.filter((b) => b.from >= 1);
const rawMax = Math.max(...rawBins.map((b) => b.count));
const logMax = Math.max(...logBins.map((b) => b.count));
const BARS = Math.min(rawBins.length, logBins.length);

const VIEW = {
  raw: {
    skew: target.skewRaw,
    digits: 1,
    label: "Raw hectares",
    describe: `Burned area in hectares: ${formatInt(rawBins[0].count)} of ${formatInt(target.rawFine.bins.reduce((n, b) => n + b.count, 0) + target.rawFine.beyondLimit)} fires sit in the first bar, and the tail runs to ${formatHa(target.max)}.`,
    axis: [formatHa(0), formatHa(target.rawFine.limitHa / 2), formatHa(target.rawFine.limitHa)],
    note: `+${formatInt(target.rawFine.beyondLimit)} larger fires off the chart, up to ${formatHa(target.max)}`,
  },
  log: {
    skew: target.skewLog,
    digits: 2,
    label: "log(1 + area)",
    describe: "Burned area after log(1 + area): close to a bell curve.",
    axis: [formatHa(Math.expm1(logBins[0].from)), formatHa(Math.expm1(9)), formatHa(Math.expm1(logBins.at(-1)!.to))],
    note: "Every fire on one scale, from a few hectares to tens of millions",
  },
} as const;

/** Counts the skew number from its current value to the next one. */
function useCountTo(value: number, digits: number, animate: boolean) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const from = shown.current;
    if (!animate || from === value) {
      shown.current = value;
      el.textContent = value.toFixed(digits);
      return;
    }
    const start = performance.now();
    const DURATION = 800;
    let frame = requestAnimationFrame(function step(now) {
      const p = Math.min(1, (now - start) / DURATION);
      const eased = 1 - Math.pow(1 - p, 3);
      shown.current = from + (value - from) * eased;
      el.textContent = shown.current.toFixed(p < 1 ? 1 : digits);
      if (p < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, digits, animate]);

  return ref;
}

export function SkewPanel() {
  const reduced = usePrefersReducedMotion();
  const [choice, setChoice] = useState<View | null>(null);
  const [played, setPlayed] = useState(false);
  const panel = useRef<HTMLDivElement>(null);

  // One reveal: the first time the chart is in view, Raw morphs into Log.
  useEffect(() => {
    const el = panel.current;
    if (!el) return;
    let timer: number | undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        timer = window.setTimeout(() => setPlayed(true), 700);
      },
      { threshold: 0.5 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, []);

  const view: View = choice ?? (played || reduced ? "log" : "raw");
  const v = VIEW[view];
  const number = useCountTo(v.skew, v.digits, !reduced);

  const writtenMonth = Number(fileWrittenDate.slice(5, 7));
  const after = year2026ByMonth.reduce((n, m) => n + m.afterFileWritten, 0);
  const monthMax = Math.max(...year2026ByMonth.map((m) => m.events));

  return (
    <div className="skew" ref={panel}>
      <figure className="skew-chart">
        <div className="skew-head">
          <div className="skew-figure">
            <span className="skew-number" ref={number}>
              {VIEW.raw.skew.toFixed(VIEW.raw.digits)}
            </span>
            <span className="skew-unit">skew</span>
          </div>
          <div className="skew-switch" role="group" aria-label="Scale of burned area">
            {(Object.keys(VIEW) as View[]).map((key) => (
              <button key={key} type="button" aria-pressed={view === key} onClick={() => setChoice(key)}>
                {VIEW[key].label}
              </button>
            ))}
          </div>
        </div>

        <div className={`skew-bars skew-${view}`} role="img" aria-label={v.describe}>
          {Array.from({ length: BARS }, (_, i) => {
            const h = view === "raw" ? rawBins[i].count / rawMax : logBins[i].count / logMax;
            return <span key={i} style={{ "--h": Math.max(0.006, h), "--i": i, background: heatColor(i / (BARS - 1)) } as CSSProperties} />;
          })}
        </div>
        <div className="skew-axis" aria-hidden="true">
          {v.axis.map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
        <figcaption>
          <span className="skew-note">{v.note}</span>
          <span>
            The largest 1 % of fires hold {formatPct(target.top1Share)} of all burned area. A model trained on raw hectares would chase a few giant fires, so
            PYRA models log(1 + area).
          </span>
        </figcaption>
      </figure>

      <div className="skew-side">
        <article className="skew-fact">
          <p className="skew-fact-figure">{formatPct(severityRule.matches / severityRule.rows)}</p>
          <h3>of severity labels follow an exact rule on the answer</h3>
          <p className="skew-rule">
            <code>max(class(area), class(FRP))</code>
            <span aria-hidden="true">=</span>
            <code>severity</code>
          </p>
          <div className="skew-meter" role="img" aria-label={`${formatInt(severityRule.matches)} of ${formatInt(severityRule.rows)} rows match the rule`}>
            <span style={{ "--fill": severityRule.matches / severityRule.rows } as CSSProperties} />
          </div>
          <p className="skew-fact-note">
            {formatInt(severityRule.matches)} / {formatInt(severityRule.rows)} rows match. Severity, emissions and evacuations come from burned area, so they are removed.
          </p>
        </article>

        <article className="skew-fact">
          <p className="skew-fact-figure">{formatInt(after)}</p>
          <h3>fires are dated after the file itself was written</h3>
          <div
            className="skew-months"
            role="img"
            aria-label={`Fires per month in 2026. The file was written on 31 May; ${year2026ByMonth
              .filter((m) => m.afterFileWritten > 0)
              .map((m) => `${MONTHS_SHORT[m.month - 1]} ${m.afterFileWritten}`)
              .join(", ")} came after it.`}
          >
            {year2026ByMonth.map((m) => (
              <span key={m.month} className={m.afterFileWritten > 0 ? "is-after" : undefined} title={`${MONTHS_SHORT[m.month - 1]} 2026: ${m.events} fires`}>
                <i style={{ "--h": m.events / monthMax } as CSSProperties} />
                <b>{MONTHS_SHORT[m.month - 1][0]}</b>
              </span>
            ))}
            <em style={{ "--at": writtenMonth / 12 } as CSSProperties}>File written, 31 May</em>
          </div>
          <p className="skew-fact-note">A file cannot record fires that had not happened yet. Results here show method, not real-world skill.</p>
        </article>
      </div>
    </div>
  );
}
