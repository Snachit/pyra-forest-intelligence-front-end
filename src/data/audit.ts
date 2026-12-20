/**
 * Audit content shown in the dashboard.
 *
 * Every statement here is copied from the backend reports, not invented:
 *   - reports/dataset_audit.md       (feature classes, leakage evidence)
 *   - reports/dataset_provenance.md  (synthetic-data evidence)
 *   - docs/workmap.md                (decisions D1–D10)
 * If a report changes, update this file with it.
 */
// Measured results, copied from the backend's run files by `npm run data:backend`.
import results from "./backend-results.json";

export type FeatureStatus = "allowed" | "excluded" | "pending";

export type FeaturePolicy = {
  feature: string;
  status: FeatureStatus;
  /** One line, plain language: why the feature has this status. */
  reason: string;
};

export const featurePolicy: FeaturePolicy[] = [
  // Allowed: plausibly known before a fire starts (workmap D3)
  { feature: "day_of_year → sin / cos", status: "allowed", reason: "The date is known in advance. Cyclic encoding keeps 31 Dec next to 1 Jan." },
  { feature: "hemisphere", status: "allowed", reason: "Derived from latitude, so the model can learn that seasons flip south of the equator." },
  { feature: "latitude, longitude", status: "allowed", reason: "The place you ask about. The natural input for an estimate." },
  { feature: "continent", status: "allowed", reason: "A coarse grouping that still applies to regions the model has not seen." },
  { feature: "climate_zone", status: "allowed", reason: "A static description of the landscape, known long before any fire." },
  { feature: "vegetation_type", status: "allowed", reason: "A static proxy for fuel, known long before any fire." },

  // Excluded: leakage or post-event information
  { feature: "severity", status: "excluded", reason: "An exact rule on burned area and FRP. It reproduces the label on 100 % of rows." },
  { feature: "co2 / pm25 / pm10 / co / ch4 emissions", status: "excluded", reason: "Burned area × a per-hectare factor. Spearman 0.96–0.98 with the target." },
  { feature: "burn_area_km2", status: "excluded", reason: "The target divided by 100." },
  { feature: "fire_radiative_power_mw", status: "excluded", reason: "Measured on an active fire, so it does not exist before ignition." },
  { feature: "fire_duration_days", status: "excluded", reason: "Only known once the fire is over." },
  { feature: "contained", status: "excluded", reason: "The outcome of firefighting." },
  { feature: "evacuations, structures", status: "excluded", reason: "Consequences of the fire, derived from severity." },
  { feature: "detection_satellite, detection_confidence", status: "excluded", reason: "Exist only after detection. Satellites appear years before their launch." },
  { feature: "human_caused", status: "excluded", reason: "The cause comes from an investigation after the fire." },
  { feature: "climate_anomaly_year", status: "excluded", reason: "A hindsight label for famous disaster seasons. Used only to split the evaluation." },
  { feature: "enso_phase", status: "excluded", reason: "An exact sine wave of the year that disagrees with NOAA's real ENSO record." },

  // Pending: timing of measurement cannot be verified (workmap D4, D5)
  { feature: "air temperature, humidity, wind", status: "pending", reason: "Nothing says when they were measured. No signal in this data (ρ ≈ 0). Ablation only." },
  { feature: "drought_index", status: "pending", reason: "Its signal comes only through the anomaly years. Ablation only, labelled as an assumption." },
  { feature: "region_id", status: "pending", reason: "Useful for known regions but cannot generalise to new ones. Tested separately." },
];

export type Evidence = {
  title: string;
  figure: string;
  detail: string;
  /** Section of the provenance report this comes from. */
  ref: string;
};

export const provenanceEvidence: Evidence[] = [
  {
    title: "Events dated after the file was written",
    figure: "300",
    detail: "The file's stored time is 31 May 2026, yet 300 events fall between June and December 2026. Eight are dated after 18 Dec 2026.",
    ref: "Provenance A1",
  },
  {
    title: "ENSO is a sine wave",
    figure: "sin(1.65·t)",
    detail: "enso_phase equals round(sin(1.6535 × (year − 2001)), 3) for every year. Against NOAA's index it correlates at −0.23.",
    ref: "Provenance A3",
  },
  {
    title: "Satellites before their launch",
    figure: "2,651",
    detail: "Detections credited to VIIRS, Sentinel-3 and Landsat 8 before those satellites existed. The satellite mix never changes over 26 years.",
    ref: "Provenance A5",
  },
  {
    title: "A fire larger than its state",
    figure: "212 %",
    detail: "One Washington fire covers 39.1 M ha, more than twice the area of the whole state.",
    ref: "Provenance A9",
  },
  {
    title: "A faulty season rule",
    figure: "1,775",
    detail: "South of the equator only Summer and Winter were swapped, so March reads as Spring and September–November as Autumn.",
    ref: "Provenance A4",
  },
  {
    title: "Rows written by a loop",
    figure: "42 × 26",
    detail: "The file is exactly 1,092 blocks, one per region and year, ordered year then region, like a generator's nested loop.",
    ref: "Provenance A2",
  },
];

/** Plain-language text for the five ladder steps, in the backend's order. */
const LADDER_TEXT = [
  { label: "Pre-ignition only", detail: "Date, location, continent, climate zone, vegetation: what PYRA uses", honest: true },
  { label: "+ hindsight", detail: "A flag for famous disaster seasons", honest: false },
  { label: "+ during the fire", detail: "Radiative power and duration", honest: false },
  { label: "+ after the fire", detail: "Severity, evacuations, structures", honest: false },
  { label: "+ emissions", detail: "Computed from the burned area itself", honest: false },
];

/**
 * The honesty experiment: the same XGBoost pipeline, trained on 2001–2020 and
 * scored on 2021–2022; each step adds columns that would not exist before a fire.
 */
export const leakageLadder = {
  runId: results.source.experimentsRun,
  steps: results.leakageLadder.map((s, i) => ({ ...LADDER_TEXT[i], inputs: s.inputs, r2Log: s.r2Log })),
  /** Random 5-fold CV inside 2001–2020, then the same model on 2021–2022. */
  randomSplit: { randomCv: results.randomSplit[0].r2Log, laterYears: results.randomSplit[1].r2Log },
};

/**
 * The add-on experiment: columns whose timing could not be verified, added to
 * the core inputs one group at a time. Change in RMSE (log) against the core
 * model of the same family; negative is better, and a gain counts only when the
 * whole 95 % interval is below zero.
 */
export const addOnExperiment = {
  runId: results.source.experimentsRun,
  rows: results.addOns.filter((r) => r.diffVsCore !== null),
  core: results.addOns.filter((r) => r.diffVsCore === null),
};

/** Size classes on the test years: real class (rows) against predicted class (columns). */
export const sizeClasses = { runId: results.source.finalEvaluationRun, ...results.sizeClasses };
