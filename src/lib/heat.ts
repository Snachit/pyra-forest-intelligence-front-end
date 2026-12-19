/**
 * The ember heat scale: colour encodes burned area.
 * Dim ember for small fires → ember → near-white flare for the largest.
 * Interpolated on a log scale, because the target spans 4 ha to 39 M ha.
 */
const STOPS: [number, [number, number, number]][] = [
  [0, [122, 46, 22]], // smoulder  #7a2e16
  [0.5, [255, 106, 43]], // ember   #ff6a2b
  [1, [255, 226, 190]], // flare    #ffe2be
];

export function heatT(value: number, min: number, max: number): number {
  const lo = Math.log1p(min);
  const hi = Math.log1p(max);
  if (hi === lo) return 0.5;
  return Math.min(1, Math.max(0, (Math.log1p(value) - lo) / (hi - lo)));
}

export function heatRgb(t: number): [number, number, number] {
  for (let i = 1; i < STOPS.length; i++) {
    const [t1, c1] = STOPS[i];
    const [t0, c0] = STOPS[i - 1];
    if (t <= t1) {
      const k = (t - t0) / (t1 - t0);
      return [0, 1, 2].map((j) => Math.round(c0[j] + (c1[j] - c0[j]) * k)) as [number, number, number];
    }
  }
  return STOPS.at(-1)![1];
}

export const heatColor = (t: number) => {
  const [r, g, b] = heatRgb(t);
  return `rgb(${r} ${g} ${b})`;
};
