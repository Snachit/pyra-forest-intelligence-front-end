/**
 * The role of each of the 39 dataset columns, in CSV order.
 * Copied from the backend's feature policy (src/pyra/domain/feature_policy.py in
 * "PYRA — Forest Intelligence Backend"), which the training pipeline enforces.
 * Regenerate rather than edit by hand if that policy changes.
 */
export type ColumnRole = "target" | "used" | "tested" | "split" | "removed";

export type DatasetColumn = { name: string; role: ColumnRole; reason: string };

export const columns: DatasetColumn[] = [
  { name: "event_id", role: "removed", reason: "Identifier." },
  { name: "date", role: "split", reason: "Filters future-dated events (cut-off in config)." },
  { name: "year", role: "split", reason: "Defines the chronological train/validation/test split." },
  { name: "month", role: "removed", reason: "Determined by day_of_year." },
  { name: "day_of_year", role: "used", reason: "Known in advance; encoded cyclically (replaces month and season)." },
  { name: "season", role: "removed", reason: "Wrong for 1,775 Southern-Hemisphere events; redundant with day_of_year." },
  { name: "region_id", role: "tested", reason: "Region identity; only meaningful for regions seen in training." },
  { name: "region_name", role: "removed", reason: "Same information as region_id." },
  { name: "country", role: "removed", reason: "Determined by region." },
  { name: "continent", role: "used", reason: "Static descriptor; generalises to unseen regions." },
  { name: "latitude", role: "used", reason: "Location of interest; also gives the hemisphere." },
  { name: "longitude", role: "used", reason: "Location of interest." },
  { name: "climate_zone", role: "used", reason: "Static landscape descriptor." },
  { name: "vegetation_type", role: "used", reason: "Static fuel proxy." },
  { name: "fire_radiative_power_mw", role: "removed", reason: "Leakage: measured on an active fire, after ignition." },
  { name: "burn_area_hectares", role: "target", reason: "The value to predict: burned area in hectares." },
  { name: "burn_area_km2", role: "removed", reason: "Leakage: the target divided by 100." },
  { name: "severity", role: "removed", reason: "Leakage: exact rule on burned area and fire radiative power." },
  { name: "fire_duration_days", role: "removed", reason: "Leakage: known only after the fire." },
  { name: "contained", role: "removed", reason: "Leakage: outcome of firefighting." },
  { name: "human_caused", role: "removed", reason: "Not available before ignition (post-fire investigation)." },
  { name: "detection_satellite", role: "removed", reason: "Leakage: exists only after detection; anachronistic values." },
  { name: "detection_confidence", role: "removed", reason: "Leakage: exists only after detection." },
  { name: "co2_emissions_tonnes", role: "removed", reason: "Leakage: computed from burned area." },
  { name: "pm25_emissions_tonnes", role: "removed", reason: "Leakage: computed from burned area." },
  { name: "pm10_emissions_tonnes", role: "removed", reason: "Leakage: computed from burned area." },
  { name: "co_emissions_tonnes", role: "removed", reason: "Leakage: computed from burned area." },
  { name: "ch4_emissions_tonnes", role: "removed", reason: "Leakage: computed from burned area." },
  { name: "air_temp_celsius", role: "tested", reason: "Measurement timing unverifiable; assumed pre-ignition only in the ablation." },
  { name: "relative_humidity_pct", role: "tested", reason: "Measurement timing unverifiable." },
  { name: "wind_speed_kmh", role: "tested", reason: "Measurement timing unverifiable." },
  { name: "wind_direction", role: "tested", reason: "Measurement timing unverifiable." },
  { name: "drought_index", role: "tested", reason: "Timing unverifiable; signal exists only through anomaly years." },
  { name: "structures_threatened", role: "removed", reason: "Leakage: assessed during the fire; follows from severity." },
  { name: "structures_destroyed", role: "removed", reason: "Leakage: post-event damage." },
  { name: "evacuation_orders", role: "removed", reason: "Leakage: set for every Extreme fire; follows from severity." },
  { name: "people_evacuated", role: "removed", reason: "Leakage: post-event count." },
  { name: "enso_phase", role: "removed", reason: "Not real ENSO: an exact sine wave of the year." },
  { name: "climate_anomaly_year", role: "removed", reason: "Hindsight label of famous disaster seasons (used for evaluation breakdown only)." },
];

export const ROLE_INFO: Record<ColumnRole, { label: string; order: number }> = {
  used: { label: "Used by the model", order: 0 },
  tested: { label: "Tested separately", order: 1 },
  split: { label: "Only splits the years", order: 2 },
  removed: { label: "Removed", order: 3 },
  target: { label: "The target", order: 4 },
};

export const roleCounts = columns.reduce(
  (counts, column) => ({ ...counts, [column.role]: counts[column.role] + 1 }),
  { target: 0, used: 0, tested: 0, split: 0, removed: 0 } as Record<ColumnRole, number>,
);
