/**
 * The month bar under the hero globe: play/pause, then one button per month
 * with a small bar of how many fires the dataset records in that month.
 */
import { formatInt } from "@/lib/format";
import { MONTHS_LONG, MONTHS_SHORT, stats } from "@/lib/stats";
import type { CSSProperties } from "react";

const monthMax = Math.max(...stats.byMonth.map((m) => m.events));

type Props = {
  month: number;
  playing: boolean;
  nearPeak: number;
  onToggle: () => void;
  onPick: (month: number) => void;
};

export function SeasonScrubber({ month, playing, nearPeak, onToggle, onPick }: Props) {
  return (
    <div className="season">
      <div className="season-bar">
        <button type="button" className="season-play" onClick={onToggle} aria-label={playing ? "Pause the fire season" : "Play the fire season"}>
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            {playing ? (
              <>
                <rect x="3" y="2.5" width="2.6" height="9" rx="0.8" fill="currentColor" />
                <rect x="8.4" y="2.5" width="2.6" height="9" rx="0.8" fill="currentColor" />
              </>
            ) : (
              <path d="M4 2.6v8.8a.6.6 0 0 0 .9.5l7-4.4a.6.6 0 0 0 0-1L4.9 2.1a.6.6 0 0 0-.9.5Z" fill="currentColor" />
            )}
          </svg>
        </button>
        <div className="season-months" role="group" aria-label="Month">
          {stats.byMonth.map((m, i) => (
            <button
              key={m.month}
              type="button"
              aria-pressed={i === month}
              aria-label={`${MONTHS_LONG[i]}: ${formatInt(m.events)} fires`}
              title={`${MONTHS_LONG[i]}: ${formatInt(m.events)} fires`}
              onClick={() => onPick(i)}
            >
              <i style={{ "--h": m.events / monthMax } as CSSProperties} />
              <b>{MONTHS_SHORT[i][0]}</b>
            </button>
          ))}
        </div>
      </div>
      <p className="season-caption" aria-live="polite">
        <strong>{MONTHS_LONG[month]}</strong>
        <span>{formatInt(stats.byMonth[month].events)} fires in the dataset</span>
        <span>
          {nearPeak} of {stats.regions.length} regions near their peak
        </span>
      </p>
    </div>
  );
}
