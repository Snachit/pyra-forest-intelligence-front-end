"use client";

/**
 * Model card. Reads GET /model/info when the API is up; until then it shows
 * the planned setup with every measured value marked as pending.
 * Nothing here is ever filled with made-up numbers.
 */
import { useEffect, useState } from "react";
import { Panel, StatusChip } from "@/components/hud/hud";
import { fetchModelInfo } from "@/lib/api/client";
import type { ModelInfo, ModelMetric } from "@/lib/api/contract";
import { formatHa } from "@/lib/format";
import { stats } from "@/lib/stats";

const PLANNED_MODELS = ["Global median (baseline)", "Per-region median (baseline)", "Linear regression", "Random forest", "XGBoost"];
const PLANNED_FEATURES = ["doy_sin", "doy_cos", "hemisphere", "latitude", "longitude", "continent", "climate_zone", "vegetation_type"];

export function ModelCard() {
  const [info, setInfo] = useState<ModelInfo | null | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    fetchModelInfo().then((i) => !cancelled && setInfo(i));
    return () => {
      cancelled = true;
    };
  }, []);

  const live = !!info;
  const metrics: (ModelMetric | { model: string })[] = info?.metrics.validation ?? PLANNED_MODELS.map((model) => ({ model }));
  const features = info?.features ?? PLANNED_FEATURES;
  const split = info?.split ?? {
    train: `2001–2020 · ${stats.splits[0].events.toLocaleString("en-GB")} fires`,
    validation: `2021–2022 · ${stats.splits[1].events.toLocaleString("en-GB")} fires`,
    test: `2023–2026 · ${stats.splits[2].events.toLocaleString("en-GB")} fires`,
  };

  const value = (m: ModelMetric | { model: string }, key: keyof ModelMetric, format: (n: number) => string) =>
    key in m && typeof (m as ModelMetric)[key] === "number" ? format((m as ModelMetric)[key] as number) : <span className="pending-value">pending</span>;

  return (
    <>
      <div className="grid-1-2">
        <Panel title="Setup" status={live ? "live" : "pending"}>
          <dl className="spec">
            <div>
              <dt>Model</dt>
              <dd>{info ? `${info.selected_model} · v${info.version}` : "Chosen on validation RMSE (log scale)"}</dd>
            </div>
            <div>
              <dt>Target</dt>
              <dd>log(1 + burned area in ha), back-transformed to a median with exp(x) − 1</dd>
            </div>
            <div>
              <dt>Training</dt>
              <dd>{split.train}</dd>
            </div>
            <div>
              <dt>Validation</dt>
              <dd>{split.validation}</dd>
            </div>
            <div>
              <dt>Test, used once</dt>
              <dd>{split.test}</dd>
            </div>
            <div>
              <dt>Packaging</dt>
              <dd>One scikit-learn pipeline, preprocessing and model together, saved with joblib</dd>
            </div>
            <div>
              <dt>Data fingerprint</dt>
              <dd>
                <code>{(info?.data_sha256 ?? stats.source.sha256).slice(0, 16)}…</code>
              </dd>
            </div>
            {info && (
              <div>
                <dt>Trained</dt>
                <dd>{info.trained_at}</dd>
              </div>
            )}
          </dl>
        </Panel>

        <Panel instrument title="Validation results" note="Model selection uses RMSE on the log scale. Hectare errors are reported too, but a few giant fires dominate them." status={live ? "live" : "pending"}>
          <div className="table-wrap">
            <table className="metrics">
              <thead>
                <tr>
                  <th scope="col">Model</th>
                  <th scope="col">RMSE (log)</th>
                  <th scope="col">MAE (log)</th>
                  <th scope="col">R² (log)</th>
                  <th scope="col">Median error</th>
                </tr>
              </thead>
              <tbody>
                {metrics.map((m) => (
                  <tr key={m.model} className={info?.selected_model === m.model ? "selected" : undefined}>
                    <th scope="row">{m.model}</th>
                    <td>{value(m, "rmse_log", (n) => n.toFixed(3))}</td>
                    <td>{value(m, "mae_log", (n) => n.toFixed(3))}</td>
                    <td>{value(m, "r2_log", (n) => n.toFixed(3))}</td>
                    <td>{value(m, "median_ae_ha", (n) => formatHa(n))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!live && (
            <p className="panel-foot">
              <span>
                The backend has not trained these models yet. When <code>GET /model/info</code> answers, this table fills in from the saved model card.
              </span>
            </p>
          )}
        </Panel>
      </div>

      <Panel title="Inputs the model receives" note="Each one is known before a fire starts. See the data audit for everything that was left out and why.">
        <ul className="feature-chips">
          {features.map((f) => (
            <li key={f}>
              <code>{f}</code>
            </li>
          ))}
        </ul>
        <p className="panel-foot">
          <StatusChip kind={live ? "live" : "pending"}>{live ? "From the model card" : "Planned feature set"}</StatusChip>
        </p>
      </Panel>
    </>
  );
}
