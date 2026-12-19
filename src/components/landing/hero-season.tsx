"use client";

/**
 * The hero: a large Earth centred behind the headline, with the 42 regions lit
 * by how active each one is in the month shown, relative to its own peak month
 * (real counts from the dataset). The page's copy is passed as children and
 * sits centred on the planet.
 *
 * On load the month plays through one year once, starting and ending on the
 * current month, then rests there. There are no controls; hovering a region
 * tells its count for the month. Clicking a region opens the estimator for it.
 */
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { Globe } from "@/components/globe/globe";
import { formatInt } from "@/lib/format";
import { MONTHS_SHORT, stats, type Region } from "@/lib/stats";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";

const STEP_MS = 1600;
/** Wait for the splash to clear before the year starts playing. */
const FIRST_STEP_MS = 3000;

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
  const [step, setStep] = useState(0);
  const playing = !reduced && step < 12;
  const month = (today + step) % 12;

  // Advance one month at a time; after a full year it rests on today's month.
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => setStep((s) => s + 1), step === 0 ? FIRST_STEP_MS : STEP_MS);
    return () => window.clearTimeout(timer);
  }, [playing, step]);

  const intensity = useMemo(() => Object.fromEntries([...shares].map(([id, s]) => [id, s[month]])), [month]);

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
      <div className="hero-copy">{children}</div>
    </>
  );
}
