/**
 * Client for the PYRA FastAPI backend.
 *
 * Configuration: set NEXT_PUBLIC_PYRA_API_URL (e.g. http://localhost:8000).
 * - Not set, or the API does not answer → the UI uses the regional baseline
 *   and says so. Nothing breaks during the demo if the API is down.
 * - Set and healthy → requests go to the trained model.
 *
 * The UI never computes ML itself. It only calls these functions.
 */
import type { ApiStatus, Estimate, Health, ModelInfo, PredictRequest, PredictResponse } from "./contract";
import { baselineEstimate } from "./baseline";
import type { Region } from "../stats";

export const API_URL = process.env.NEXT_PUBLIC_PYRA_API_URL?.replace(/\/$/, "") ?? "";

const TIMEOUT_MS = 4000;

async function getJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`${init?.method ?? "GET"} ${path} returned ${response.status}${body ? `: ${body.slice(0, 200)}` : ""}`);
  }
  return response.json() as Promise<T>;
}

export async function checkHealth(): Promise<ApiStatus> {
  if (!API_URL) return "not-configured";
  try {
    const health = await getJson<Health>("/health");
    return health.status === "ok" && health.model_loaded ? "online" : "offline";
  } catch {
    return "offline";
  }
}

export async function fetchModelInfo(): Promise<ModelInfo | null> {
  if (!API_URL) return null;
  try {
    return await getJson<ModelInfo>("/model/info");
  } catch {
    return null;
  }
}

/**
 * Ask the model for an estimate. Falls back to the regional baseline when the
 * API is not configured or fails; `source` tells the UI which one answered.
 */
export async function estimate(request: PredictRequest, region: Region): Promise<Estimate> {
  if (!API_URL) return baselineEstimate(region);
  try {
    const result = await getJson<PredictResponse>("/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
    });
    return { ...result, source: "model" };
  } catch {
    return baselineEstimate(region);
  }
}
