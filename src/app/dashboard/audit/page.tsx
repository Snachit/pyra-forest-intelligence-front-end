import type { Metadata } from "next";
import type React from "react";
import { Icon } from "@/components/hud/icon";
import { PageHeader, Panel, StatusChip } from "@/components/hud/hud";
import { addOnExperiment, featurePolicy, leakageLadder, provenanceEvidence, type FeatureStatus } from "@/data/audit";

export const metadata: Metadata = { title: "Data audit" };

const columns: { status: FeatureStatus; title: string; note: string }[] = [
  { status: "allowed", title: "Used by the model", note: "Known before a fire starts" },
  { status: "excluded", title: "Excluded", note: "Leak the answer, or only exist after the fire" },
  { status: "pending", title: "Tested separately", note: "Timing unknown, kept out of the main model" },
];

const MODEL_LABEL: Record<string, string> = { ridge: "Ridge", xgboost: "XGBoost" };
const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(3)}`;

// Shared scale for the add-on intervals, padded, always showing zero.
const lows = addOnExperiment.rows.map((r) => r.ciLow ?? 0);
const highs = addOnExperiment.rows.map((r) => r.ciHigh ?? 0);
const DOMAIN = [Math.min(0, ...lows) - 0.01, Math.max(0, ...highs) + 0.01] as const;
const at = (v: number) => `${((v - DOMAIN[0]) / (DOMAIN[1] - DOMAIN[0])) * 100}%`;

export default function AuditPage() {
  return (
    <>
      <PageHeader
        title="Data audit"
        lede="Before training anything, every column was asked three questions: is it known before ignition, does it make sense, and does it generalise? This page shows the answers."
      >
        <StatusChip kind="real">From the audit reports</StatusChip>
      </PageHeader>

      <section className="policy" aria-label="Feature policy">
        {columns.map((c) => {
          const items = featurePolicy.filter((f) => f.status === c.status);
          return (
            <div key={c.status} className={`policy-col policy-${c.status}`}>
              <header>
                <h2>
                  {c.title} <span className="policy-count">{items.length}</span>
                </h2>
                <p>{c.note}</p>
              </header>
              <ul>
                {items.map((f) => (
                  <li key={f.feature}>
                    <code>{f.feature}</code>
                    <p>{f.reason}</p>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </section>

      <Panel
        className="evidence-panel"
        title="Why we treat the data as synthetic"
        note="No source, provider or generation script could be found. The file itself contains evidence that it was produced by a program."
      >
        <div className="evidence-grid">
          {provenanceEvidence.map((e) => (
            <article key={e.title} className="evidence">
              <span className="evidence-figure">{e.figure}</span>
              <h3>{e.title}</h3>
              <p>{e.detail}</p>
              <span className="evidence-ref">{e.ref}</span>
            </article>
          ))}
        </div>
        <p className="panel-foot">
          <Icon name="info" size={15} />
          This is a strong inference, not a proof. Until a real source is confirmed, results demonstrate a correct method, not real-world predictive skill.
        </p>
      </Panel>

      <Panel
        instrument
        title="The honesty experiment"
        note="The same XGBoost, trained on 2001–2020 and scored on 2021–2022. Each step adds columns that would not exist before a fire starts."
        status="real"
      >
        <ol className="ladder">
          {leakageLadder.steps.map((s) => (
            <li key={s.label} className={s.honest ? "ladder-row is-honest" : "ladder-row"}>
              <div className="ladder-label">
                <strong>{s.label}</strong>
                <span>
                  {s.detail} · {s.inputs} inputs
                </span>
              </div>
              <div className="ladder-bar" aria-hidden="true">
                <i style={{ "--v": Math.max(0, s.r2Log) } as React.CSSProperties} />
              </div>
              <span className="ladder-value">
                R² <b>{s.r2Log.toFixed(3)}</b>
              </span>
            </li>
          ))}
        </ol>
        <p className="panel-foot">
          <Icon name="info" size={15} />
          <span>
            The leakiest model explains 99 % of the variation and could never be used: when you need an estimate, those columns do not exist yet. A random split
            inflates the score too: R² {leakageLadder.randomSplit.randomCv.toFixed(3)} in random cross-validation, {leakageLadder.randomSplit.laterYears.toFixed(3)} when
            the same model meets later years.
          </span>
        </p>
      </Panel>

      <Panel
        instrument
        title="Could weather or drought help?"
        note="Columns whose timing could not be verified, added to the core inputs one group at a time and scored on 2021–2022. A gain counts only if its whole 95 % interval sits below zero."
        status="real"
      >
        <div className="forest" role="table" aria-label="Change in error when each group of columns is added">
          <div className="forest-axis" role="row" aria-hidden="true">
            <span />
            <span className="forest-scale">
              <span>Better</span>
              <span>Worse</span>
            </span>
            <span />
          </div>
          {addOnExperiment.rows.map((r) => {
            const ok = r.ciLow !== null && r.ciHigh !== null;
            return (
              <div key={`${r.model}${r.inputs}`} role="row" className={r.significant ? "forest-row is-significant" : "forest-row"}>
                <span role="rowheader" className="forest-label">
                  <strong>{r.inputs}</strong>
                  <span>{MODEL_LABEL[r.model] ?? r.model}</span>
                </span>
                <span role="cell" className="forest-track" aria-hidden="true">
                  <i className="forest-zero" style={{ left: at(0) }} />
                  {ok && <i className="forest-ci" style={{ left: at(r.ciLow!), width: `calc(${at(r.ciHigh!)} - ${at(r.ciLow!)})` }} />}
                  <i className="forest-dot" style={{ left: at(r.diffVsCore!) }} />
                </span>
                <span role="cell" className="forest-value">
                  <b>{signed(r.diffVsCore!)}</b> [{signed(r.ciLow!)}, {signed(r.ciHigh!)}]
                </span>
              </div>
            );
          })}
        </div>
        <p className="panel-foot">
          <Icon name="info" size={15} />
          <span>
            Change in RMSE (log) against the core model of the same family. Drought comes closest, but every interval reaches zero or beyond: no gain is
            significant, and the timing of these columns is unknown. They stay out of the main model.
          </span>
        </p>
      </Panel>
    </>
  );
}
