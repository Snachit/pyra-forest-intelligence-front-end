/**
 * The per-region baseline, used while the trained model is not available.
 *
 * It is "baseline 2" from the dataset audit: the historical median burned
 * area of the region, with its interquartile range as the band. Any real
 * model must beat it, so showing it is honest: it is real data, and it is
 * labelled as a baseline, never as a model prediction.
 *
 * It uses the whole file (all years), so it is a description of the data,
 * not an evaluated predictor.
 */
import type { Estimate } from "./contract";
import type { Region } from "../stats";

export const BASELINE_DISCLAIMER =
  "Historical median for this region, not a model prediction. Conditional on a fire occurring. Synthetic dataset. Not a forecast.";

export function baselineEstimate(region: Region): Estimate {
  return {
    source: "baseline",
    estimated_median_ha: region.burnArea.median,
    interval_ha: [region.burnArea.p25, region.burnArea.p75],
    disclaimer: BASELINE_DISCLAIMER,
  };
}
