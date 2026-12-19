/** Number formatting shared by every view. */

const integer = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });

export const formatInt = (n: number) => integer.format(n);

/** Hectares, compact for large values: 7,790 ha · 1.14 M ha · 39.1 M ha. */
export function formatHa(n: number, withUnit = true): string {
  const unit = withUnit ? " ha" : "";
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e7 ? 1 : 2)} M${unit}`;
  if (n >= 1e4) return `${integer.format(Math.round(n / 100) * 100)}${unit}`;
  return `${integer.format(Math.round(n))}${unit}`;
}

/** Shorter axis labels: 20k, 1.2M. */
export function formatHaShort(n: number): string {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 1e3) return `${Math.round(n / 1e3)}k`;
  return String(Math.round(n));
}

export const formatPct = (share: number, digits = 0) => `${(share * 100).toFixed(digits)} %`;

/** "34.98° N, 4.43° W" */
export function formatLatLon(lat: number, lon: number): string {
  const ns = lat >= 0 ? "N" : "S";
  const ew = lon >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(2)}° ${ns}, ${Math.abs(lon).toFixed(2)}° ${ew}`;
}

/** Month ranges like "Jul–Sep" or "Nov–Feb" (wrapping the year). Lists non-contiguous months. */
export function formatMonths(months: number[], names: string[]): string {
  if (months.length === 0) return "—";
  const set = new Set(months);
  // find a start month whose previous month is not in the set (handles wrap-around)
  const runs: number[][] = [];
  const seen = new Set<number>();
  for (const m of months) {
    if (seen.has(m)) continue;
    const prev = m === 1 ? 12 : m - 1;
    if (set.has(prev) && months.length < 12) continue;
    const run = [m];
    seen.add(m);
    let next = m === 12 ? 1 : m + 1;
    while (set.has(next) && !seen.has(next)) {
      run.push(next);
      seen.add(next);
      next = next === 12 ? 1 : next + 1;
    }
    runs.push(run);
  }
  return runs
    .map((run) => (run.length === 1 ? names[run[0] - 1] : `${names[run[0] - 1]}–${names[run.at(-1)! - 1]}`))
    .join(", ");
}
