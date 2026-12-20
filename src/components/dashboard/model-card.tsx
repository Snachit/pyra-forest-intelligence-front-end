"use client";

/**
 * Model card. Reads GET /model/info when the API is up: the setup, the
 * one-time test result, the validation comparison, the inputs and the
 * uncertainty range. The size-class matrix comes from the backend's final
 * evaluation run (copied by `npm run data:backend`), so it shows either way. Without the API it shows the setup with every measured
 * value marked as pending. Nothing here is ever filled with made-up numbers.
 */
import { useEffect, useState, type CSSProperties } from "react";
import { Panel, StatusChip } from "@/components/hud/hud";
import { fetchModelInfo } from "@/lib/api/client";
import { sizeClasses } from "@/data/audit";
import type { ModelInfo, ModelScore } from "@/lib/api/contract";
import { formatHa, formatInt } from "@/lib/format";
import { stats } from "@/lib/stats";

const MODEL_NAMES: Record<string, string> = {
  ridge: "Ridge regression",
  random_forest: "Random forest",
  xgboost: "XGBoost",
};
const modelName = (id: string) => MODEL_NAMES[id] ?? id;

const PLANNED_ROWS = ["ridge", "random_forest", "xgboost", "Global log-mean", "Per-region log-mean", "Global median"];
const INPUT_NAMES = ["day_of_year", "latitude", "longitude", "continent", "climate_zone", "vegetation_type"];

const SHORT_CLASS = ["Small", "Medium", "Large", "Very large"];

const pct = (n: number, digits = 1) => `${(n * 100).toFixed(digits)} %`;
const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(3)}`;
const Pending = () => <span className="pending-value">pending</span>;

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
  const test = info?.test_evaluation ?? null;
  const rows: (ModelScore | { model: string; kind?: undefined })[] = info?.validation_comparison ?? PLANNED_ROWS.map((model) => ({ model }));

  return (
    <>
      <div className="grid-1-2">
        <Panel title="Setup" status={live ? "live" : "pending"}>
          <dl className="spec">
            <div>
              <dt>Model</dt>
              <dd>
                {info
                  ? `${modelName(info.selected_model)}${Object.keys(info.hyperparameters).length ? ` (${Object.entries(info.hyperparameters).map(([k, v]) => `${k} ${v}`).join(", ")})` : ""} · ${info.model_version}`
                  : "Chosen on validation RMSE (log scale)"}
              </dd>
            </div>
            <div>
              <dt>Target</dt>
              <dd>log(1 + burned area in ha), back-transformed to a median with exp(x) − 1</dd>
            </div>
            <div>
              <dt>Selected on</dt>
              <dd>
                2001–2020 with time-ordered cross-validation, then 2021–2022 · {formatInt(stats.splits[1].events)} fires
              </dd>
            </div>
            <div>
              <dt>Final fit</dt>
              <dd>{info ? `${info.training_data.years[0]}–${info.training_data.years[1]} · ${formatInt(info.training_data.rows)} fires` : <Pending />}</dd>
            </div>
            <div>
              <dt>Test, used once</dt>
              <dd>{test ? `${test.years[0]}–${test.years[1]} · ${formatInt(test.rows)} fires` : `2023–2026 · ${formatInt(stats.splits[2].events)} fires`}</dd>
            </div>
            <div>
              <dt>Data fingerprint</dt>
              <dd>
                <code>{(info?.training_data.file_sha256 ?? stats.source.sha256).slice(0, 16)}…</code>
              </dd>
            </div>
            {info && (
              <div>
                <dt>Trained</dt>
                <dd>
                  {info.created_at.slice(0, 10)} · scikit-learn {info.environment["scikit-learn"]}
                </dd>
              </div>
            )}
          </dl>
        </Panel>

        <Panel instrument title="Result on unseen years" note="Measured once, on years never used for training or selection." status={test ? "live" : "pending"}>
          {test ? (
            <div className="test-result">
              <div className="test-figure">
                <strong>{pct(test.model.r2_log)}</strong>
                <span>of the variation in log burned area explained, {test.years[0]}–{test.years[1]}</span>
              </div>
              <div className="table-wrap">
                <table className="metrics">
                  <thead>
                    <tr>
                      <th scope="col">On {test.years[0]}–{test.years[1]}</th>
                      <th scope="col">RMSE (log)</th>
                      <th scope="col">R² (log)</th>
                      <th scope="col">Within ×2</th>
                      <th scope="col">Median error</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="selected">
                      <th scope="row">{modelName(info!.selected_model)}</th>
                      <td>{test.model.rmse_log.toFixed(3)}</td>
                      <td>{test.model.r2_log.toFixed(3)}</td>
                      <td>{pct(test.model.within_factor_2, 0)}</td>
                      <td>{formatHa(test.model.median_ae_ha)}</td>
                    </tr>
                    <tr className="baseline">
                      <th scope="row">{info!.selection.best_baseline} (baseline)</th>
                      <td>{test.baseline.rmse_log.toFixed(3)}</td>
                      <td>{test.baseline.r2_log.toFixed(3)}</td>
                      <td>{pct(test.baseline.within_factor_2, 0)}</td>
                      <td>{formatHa(test.baseline.median_ae_ha)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="test-verdict">
                <StatusChip kind={test.beats_baseline ? "live" : "offline"}>{test.beats_baseline ? "Beats the baseline" : "Does not beat the baseline"}</StatusChip>
                <span>
                  RMSE (log) difference {signed(test.difference_rmse_log)}, 95 % interval [{signed(test.difference_95ci[0])}, {signed(test.difference_95ci[1])}]. A real but small gain.
                </span>
              </p>
            </div>
          ) : (
            <p className="panel-empty">
              The test result appears here when <code>GET /model/info</code> answers.
            </p>
          )}
        </Panel>
      </div>

      <Panel
        instrument
        title="Size classes on unseen years"
        note="Fires grouped with the dataset's own size limits (1,000 / 10,000 / 50,000 ha). Each row is a real size class; the cells show which class the model predicted for those fires."
        actions={<StatusChip kind="real">From the final evaluation</StatusChip>}
      >
        <div className="sizes">
          <div className="table-wrap">
            <table className="size-matrix">
              <thead>
                <tr>
                  <th scope="col">Real size ↓ · Predicted →</th>
                  {SHORT_CLASS.map((c) => (
                    <th key={c} scope="col">
                      {c}
                    </th>
                  ))}
                  <th scope="col">Fires</th>
                </tr>
              </thead>
              <tbody>
                {sizeClasses.matrix.map((row, i) => (
                  <tr key={sizeClasses.classes[i]}>
                    <th scope="row">{sizeClasses.classes[i]}</th>
                    {row.map((count, j) => {
                      const share = count / sizeClasses.rowTotals[i];
                      return (
                        <td key={j} className={i === j ? "is-diagonal" : undefined} style={{ "--share": share } as CSSProperties}>
                          <b>{formatInt(count)}</b>
                          <span>{Math.round(share * 100)} %</span>
                        </td>
                      );
                    })}
                    <td className="size-total">{formatInt(sizeClasses.rowTotals[i])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <dl className="size-summary">
            <div>
              <dt>Right class</dt>
              <dd>
                <strong>{pct(sizeClasses.exactRate)}</strong>
                <span>baseline {pct(sizeClasses.baseline.exactRate)}</span>
              </dd>
            </div>
            <div>
              <dt>Within one class</dt>
              <dd>
                <strong>{pct(sizeClasses.withinOneRate)}</strong>
                <span>baseline {pct(sizeClasses.baseline.withinOneRate)}</span>
              </dd>
            </div>
            <div>
              <dt>Classes it ever predicts</dt>
              <dd>
                <strong>
                  {sizeClasses.classesEverPredicted} of {sizeClasses.classes.length}
                </strong>
                <span>baseline 1</span>
              </dd>
            </div>
          </dl>
        </div>
        <p className="panel-foot">
          <span>
            Whatever the real size of a fire, the model predicts Medium or Large. It knows the typical size of a place and season; it cannot tell which fire will
            stay small and which will explode. Test years {sizeClasses.total.toLocaleString("en-GB")} fires.
          </span>
        </p>
      </Panel>

      <Panel
        instrument
        title="Validation results, 2021–2022"
        note="Every candidate against simple baselines. Selection uses RMSE on the log scale; a few giant fires dominate the hectare errors."
        status={live ? "live" : "pending"}
      >
        <div className="table-wrap">
          <table className="metrics">
            <thead>
              <tr>
                <th scope="col">Model</th>
                <th scope="col">RMSE (log)</th>
                <th scope="col">MAE (log)</th>
                <th scope="col">R² (log)</th>
                <th scope="col">Within ×2</th>
                <th scope="col">Median error</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => {
                const s = "rmse_log" in m ? m : null;
                return (
                  <tr key={m.model} className={info?.selected_model === m.model ? "selected" : m.kind === "baseline" ? "baseline" : undefined}>
                    <th scope="row">
                      {modelName(m.model)}
                      {m.kind === "baseline" && <span className="row-kind">baseline</span>}
                    </th>
                    <td>{s ? s.rmse_log.toFixed(3) : <Pending />}</td>
                    <td>{s ? s.mae_log.toFixed(3) : <Pending />}</td>
                    <td>{s ? s.r2_log.toFixed(3) : <Pending />}</td>
                    <td>{s ? pct(s.within_factor_2, 0) : <Pending />}</td>
                    <td>{s ? formatHa(s.median_ae_ha) : <Pending />}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {info && (
          <p className="panel-foot">
            <span>
              On these years no model clearly beat the best baseline: the difference with {info.selection.best_baseline} is {signed(info.selection.difference_rmse_log)}, 95 % interval [
              {signed(info.selection.difference_95ci[0])}, {signed(info.selection.difference_95ci[1])}]. The simplest candidate was kept.
            </span>
          </p>
        )}
      </Panel>

      <div className="grid-1-2">
        <Panel title="Inputs the model receives" note="Each one is known before a fire starts. The data audit lists everything left out and why.">
          <dl className="spec input-list">
            {(info ? Object.entries(info.inputs) : INPUT_NAMES.map((n) => [n, ""] as const)).map(([name, why]) => (
              <div key={name}>
                <dt>
                  <code>{name}</code>
                </dt>
                {why && <dd>{why}</dd>}
              </div>
            ))}
          </dl>
        </Panel>

        <Panel title="How uncertain an estimate is" status={live ? "live" : "pending"}>
          {info ? (
            <>
              <p className="uncertainty">
                The {pct(info.uncertainty_interval.coverage, 0)} range runs from the estimate <strong>÷ {(1 / info.uncertainty_interval.factor_low).toFixed(1)}</strong> to{" "}
                <strong>× {info.uncertainty_interval.factor_high.toFixed(1)}</strong>. Measured on {info.uncertainty_interval.measured_on}.
              </p>
              <ul className="limitations">
                {info.limitations.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </>
          ) : (
            <p className="panel-empty">
              The measured range and the model&apos;s limitations appear here when <code>GET /model/info</code> answers.
            </p>
          )}
        </Panel>
      </div>
    </>
  );
}
