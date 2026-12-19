import type { Metadata } from "next";
import { Icon } from "@/components/hud/icon";
import { PageHeader, Panel, StatusChip } from "@/components/hud/hud";
import { featurePolicy, honestyExperiments, provenanceEvidence, type FeatureStatus } from "@/data/audit";

export const metadata: Metadata = { title: "Data audit" };

const columns: { status: FeatureStatus; title: string; note: string }[] = [
  { status: "allowed", title: "Used by the model", note: "Known before a fire starts" },
  { status: "excluded", title: "Excluded", note: "Leak the answer, or only exist after the fire" },
  { status: "pending", title: "Tested separately", note: "Timing unknown, kept out of the main model" },
];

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

      <Panel instrument title="The honesty experiment" note="The same model, trained twice. The gap between the two scores is what leakage would have hidden." status="pending">
        <div className="honesty">
          {honestyExperiments.map((x) => (
            <div key={x.id} className={`honesty-case honesty-${x.id}`}>
              <h3>{x.title}</h3>
              <p>{x.description}</p>
              <div className="honesty-value">
                <span className="pending-value">R² pending</span>
                <small>{x.expectation}, to be measured</small>
              </div>
            </div>
          ))}
        </div>
      </Panel>
    </>
  );
}
