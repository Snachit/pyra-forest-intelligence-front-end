/**
 * The contract between this dashboard and the PYRA FastAPI backend.
 *
 * These types mirror the backend's Pydantic schemas and model card
 * (pyra/api/schemas.py, pyra/api/main.py):
 *   GET  /health       → Health
 *   GET  /model/info   → ModelInfo
 *   POST /predict      PredictRequest → PredictResponse
 *
 * Field names use snake_case because they are the JSON the API sends.
 * If the backend schemas change, update this file first; the compiler then
 * points at every place in the UI that must follow.
 */

export type Health = {
  status: "ok";
  model_loaded: boolean;
};

/** The six raw inputs, all known before a fire starts. */
export type PredictRequest = {
  /** ISO date, YYYY-MM-DD. The backend turns it into a cyclical day of the year. */
  date: string;
  latitude: number;
  longitude: number;
  continent: string;
  climate_zone: string;
  vegetation_type: string;
};

export type PredictResponse = {
  /** Typical (median-type) burned area if a fire starts, in hectares. */
  estimate_hectares: number;
  range: {
    low_hectares: number;
    high_hectares: number;
    /** Share of validation-year fires that fell inside such a range (0.8). */
    coverage: number;
    meaning: string;
  };
  inputs_used: Record<string, string | number>;
  region: Record<string, unknown> | null;
  warnings: string[];
  model_version: string;
  model_quality: string;
  limitations: string[];
};

/** One row of the validation comparison: a candidate model or a baseline. */
export type ModelScore = {
  model: string;
  kind: "candidate" | "baseline";
  rmse_log: number;
  mae_log: number;
  r2_log: number;
  within_factor_2: number;
  within_factor_10: number;
  median_ae_ha: number;
  mae_ha: number;
  rmse_ha: number;
  cv_rmse_log: number | null;
  diff_vs_best_baseline: number | null;
  diff_ci_low: number | null;
  diff_ci_high: number | null;
};

type TestScores = { rmse_log: number; mae_log: number; r2_log: number; within_factor_2: number; median_ae_ha: number };

export type ModelInfo = {
  model_version: string;
  created_at: string;
  task: string;
  intended_use: string;
  limitations: string[];
  selected_model: string;
  hyperparameters: Record<string, number | string>;
  target: { column: string; transform: string; inverse: string };
  /** Input name → why it is allowed. */
  inputs: Record<string, string>;
  /** Column name → why it is excluded. */
  excluded_columns: Record<string, string>;
  training_data: { file_sha256: string; years: [number, number]; rows: number; event_date_cutoff: string; note: string };
  selection: {
    selected_model: string;
    best_baseline: string;
    difference_rmse_log: number;
    difference_95ci: [number, number];
    beats_best_baseline: boolean;
  };
  validation_comparison?: ModelScore[];
  test_evaluation: {
    years: [number, number];
    rows: number;
    model: TestScores;
    baseline: TestScores;
    difference_rmse_log: number;
    difference_95ci: [number, number];
    beats_baseline: boolean;
    note: string;
  } | null;
  environment: Record<string, string>;
  model_quality: string;
  uncertainty_interval: { coverage: number; factor_low: number; factor_high: number; measured_on: string };
  /** What each input accepts: numbers with the range seen in training, categories with their allowed values. */
  input_schema?: Record<string, { type: "number"; seen_min: number; seen_max: number } | { type: "category"; allowed: string[] }>;
};

/** What the estimator shows, whichever source answered. */
export type EstimateSource = "model" | "baseline";

export type Estimate = {
  source: EstimateSource;
  /** Median-type burned area in hectares. */
  hectares: number;
  /** Range in hectares, its label, and (for the model) the share of validation fires it held. */
  range: { low: number; high: number; label: string; coverage?: number };
  warnings: string[];
  disclaimer: string;
  modelVersion?: string;
  modelQuality?: string;
  /** Why the baseline answered instead of the model. */
  fallbackReason?: "not-configured" | "unreachable";
};

export type ApiStatus = "not-configured" | "checking" | "online" | "offline";
