/**
 * The per-region baseline, used when the trained model is not available.
 *
 * It is the region's historical median burned area, with its interquartile
 * range as the band. It is real data, and it is always labelled as a
 * baseline, never as a model prediction.
 *
 * It uses the whole file (all years), so it is a description of the data,
 * not an evaluated predictor.
 */
import type { Estimate } from "./contract";
import type { Region } from "../stats";

export const BASELINE_DISCLAIMER =
  "Historical median of a known region, not a model prediction. Conditional on a fire occurring. Synthetic dataset. Not a forecast.";

export function baselineEstimate(region: Region, fallbackReason: Estimate["fallbackReason"]): Estimate {
  return {
    source: "baseline",
    hectares: region.burnArea.median,
    range: { low: region.burnArea.p25, high: region.burnArea.p75, label: "Half of past fires here burned" },
    warnings: [],
    disclaimer: BASELINE_DISCLAIMER,
    fallbackReason,
  };
}
