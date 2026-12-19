/**
 * The contract between this dashboard and the PYRA FastAPI backend.
 *
 * These types mirror the planned Pydantic schemas (backend workmap, step 7):
 *   GET  /health       → Health
 *   GET  /model/info   → ModelInfo   (the backend's models/model_card.json)
 *   POST /predict      PredictRequest → PredictResponse
 *
 * Field names use snake_case because they are the JSON the API sends.
 * When the backend schemas are final, update this file first; the compiler
 * then points at every place in the UI that must follow.
 */

export type Health = {
  status: "ok";
  model_loaded: boolean;
};

/** Only features that are plausibly known before ignition (workmap D3). */
export type PredictRequest = {
  /** ISO date, YYYY-MM-DD. The backend derives day-of-year sin/cos and hemisphere. */
  date: string;
  latitude: number;
  longitude: number;
  continent: string;
  climate_zone: string;
  vegetation_type: string;
};

export type PredictResponse = {
  /** expm1 of the predicted log area: a median in hectares, not a mean. */
  estimated_median_ha: number;
  /** Optional uncertainty band in hectares, [low, high]. */
  interval_ha?: [number, number];
  disclaimer: string;
  model_version?: string;
};

export type ModelMetric = {
  model: string;
  /** Primary metric for model selection (workmap D10). */
  rmse_log: number;
  mae_log: number;
  r2_log: number;
  median_ae_ha: number;
  mae_ha?: number;
  rmse_ha?: number;
};

export type ModelInfo = {
  name: string;
  version: string;
  trained_at: string;
  data_sha256: string;
  target: string;
  features: string[];
  split: { train: string; validation: string; test: string };
  selected_model: string;
  metrics: { validation: ModelMetric[]; test?: ModelMetric[] };
  honesty?: { leaky_r2_log?: number; honest_r2_log?: number; random_split_r2_log?: number };
};

/** What the UI receives from the client, whatever answered the request. */
export type EstimateSource = "model" | "baseline";

export type Estimate = PredictResponse & {
  source: EstimateSource;
};

export type ApiStatus = "not-configured" | "checking" | "online" | "offline";
