"use client";

/**
 * The hero: a large Earth centred behind the headline, with the 42 regions lit
 * by how active each one is in the selected month, relative to its own peak
 * month (real counts from the dataset). The page's copy is passed as children
 * and sits centred on the planet, with the month bar under it. The month plays through one year once, starting and
 * ending on the current month, then stays put; the visitor can replay, pause
 * or pick a month. Clicking a region opens the estimator for it.
 */
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { Globe } from "@/components/globe/globe";
import { formatInt } from "@/lib/format";
import { MONTHS_SHORT, stats, type Region } from "@/lib/stats";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { SeasonScrubber } from "./season-scrubber";

const STEP_MS = 1600;
/** Wait for the splash to clear before the year starts playing. */
const FIRST_STEP_MS = 3000;
/** A region counts as "near its peak" when a month has at least half its busiest month's fires. */
const NEAR_PEAK = 0.5;

const shares = new Map(
  stats.regions.map((r) => {
    const peak = Math.max(...r.monthCounts);
    return [r.id, r.monthCounts.map((c) => (peak ? c / peak : 0))];
  }),
);
const peakMonth = new Map(stats.regions.map((r) => [r.id, r.monthCounts.indexOf(Math.max(...r.monthCounts))]));

/** The visitor's current month; July while prerendering, corrected on the client. */
const noSubscribe = () => () => {};
function useCurrentMonth() {
  return useSyncExternalStore(
    noSubscribe,
    () => new Date().getMonth(),
    () => 6,
  );
}

export function HeroSeason({ children }: { children: ReactNode }) {
  const router = useRouter();
  const reduced = usePrefersReducedMotion();
  const today = useCurrentMonth();
  /** A month the visitor picked, or where they paused. */
  const [chosen, setChosen] = useState<number | null>(null);
  /** Where the current run started (today's month until the visitor replays). */
  const [origin, setOrigin] = useState<number | null>(null);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  /** True once the visitor pressed play: then motion is wanted even with reduced motion. */
  const [asked, setAsked] = useState(false);
  const autoplay = playing && (!reduced || asked);

  const month = chosen ?? ((origin ?? today) + step) % 12;

  // Advance one month at a time and stop after a full year, back where the run began.
  useEffect(() => {
    if (!autoplay) return;
    const firstOfPage = step === 0 && origin === null;
    const timer = window.setTimeout(
      () => {
        const next = step + 1;
        setStep(next);
        if (next >= 12) setPlaying(false);
      },
      firstOfPage ? FIRST_STEP_MS : STEP_MS,
    );
    return () => window.clearTimeout(timer);
  }, [autoplay, step, origin]);

  const intensity = useMemo(() => Object.fromEntries([...shares].map(([id, s]) => [id, s[month]])), [month]);
  const nearPeak = useMemo(() => [...shares.values()].filter((s) => s[month] >= NEAR_PEAK).length, [month]);

  const toggle = () => {
    if (autoplay) {
      setChosen(month);
      setPlaying(false);
      return;
    }
    // Replay a full year from the month on screen.
    setOrigin(month);
    setChosen(null);
    setStep(0);
    setAsked(true);
    setPlaying(true);
  };

  const pick = (m: number) => {
    setChosen(m);
    setPlaying(false);
  };

  const labelDetail = (r: Region) =>
    `${r.country} · ${MONTHS_SHORT[month]}: ${formatInt(r.monthCounts[month])} fires, peak ${MONTHS_SHORT[peakMonth.get(r.id) ?? 0]}`;

  return (
    <>
      <Globe
        className="hero-globe"
        regions={stats.regions}
        distance={4.05}
        initialView={[24, -18]}
        intensity={intensity}
        labelDetail={labelDetail}
        onSelect={(id) => router.push(`/dashboard/estimator?region=${id}`)}
      />
      <div className="hero-veil" aria-hidden="true" />
      <div className="hero-copy">
        {children}
        <SeasonScrubber month={month} playing={autoplay} nearPeak={nearPeak} onToggle={toggle} onPick={pick} />
      </div>
    </>
  );
}
