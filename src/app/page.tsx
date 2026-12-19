import Link from "next/link";
import type { CSSProperties } from "react";
import { LogHistogram } from "@/components/charts/charts";
import { Icon } from "@/components/hud/icon";
import { StatusChip, Wordmark } from "@/components/hud/hud";
import { HeroGlobe } from "@/components/landing/hero-globe";
import { CanopyFooter } from "@/components/landing/canopy-footer";
import { LeakScanner } from "@/components/landing/leak-scanner";
import { Reveal } from "@/components/landing/reveal";
import { site } from "@/config/site";
import { IgniteButton } from "@/components/hud/ignite-button";
import { formatHa, formatInt, formatPct } from "@/lib/format";
import { stats } from "@/lib/stats";

const { totals, target } = stats;

const pipeline = [
  { step: "Raw file", detail: `${formatInt(totals.events)} fires, ${totals.columns} columns, read-only`, state: "done" },
  { step: "Audit", detail: "Leakage and provenance checked, both reports written", state: "done" },
  { step: "Feature policy", detail: "Every column given one role, enforced in code", state: "done" },
  { step: "Time-based split", detail: "Train 2001–20, validate 2021–22, test 2023–26", state: "done" },
  { step: "Models", detail: "Baselines, linear, random forest and XGBoost compared; model card written", state: "done" },
  { step: "API", detail: "FastAPI serving the saved pipeline: /predict and /model/info", state: "done" },
  { step: "Dashboard", detail: "Real data today; connecting the live estimates to the API", state: "current" },
] as const;

const stateText = { done: "Done", current: "In progress" } as const;

export default function Home() {
  return (
    <>
      <main className="landing" id="top">
        <section className="hero" aria-labelledby="hero-title">
          <HeroGlobe />
          <div className="hero-veil" aria-hidden="true" />
          <header className="site-header">
            <Link href="/" className="wordmark-link" aria-label="PYRA home">
              <Wordmark withTagline />
            </Link>
            <nav aria-label="Main">
              <Link href="/dashboard">Dashboard</Link>
              <Link href="/dashboard/audit">Data audit</Link>
              <Link href="/dashboard/estimator">Estimator</Link>
            </nav>
          </header>

          <div className="hero-copy">
            <h1 id="hero-title">If a fire starts here, how large could it grow?</h1>
            <p className="hero-lede">
              PYRA estimates the burned area of a wildfire from what is known before it ignites: the place, the time of year, the climate and the vegetation. It is
              an academic machine-learning project, built on a dataset we audited and found to be synthetic.
            </p>
            <div className="hero-actions">
              <IgniteButton href="/dashboard">Open the dashboard</IgniteButton>
              <IgniteButton href="/dashboard/audit" variant="ghost">
                See the data audit
              </IgniteButton>
            </div>
          </div>

          <dl className="hero-readout">
            <div>
              <dt>Fires recorded</dt>
              <dd>{formatInt(totals.events)}</dd>
            </div>
            <div>
              <dt>Regions, {totals.countries} countries</dt>
              <dd>{totals.regions}</dd>
            </div>
            <div>
              <dt>Years covered</dt>
              <dd>
                {totals.firstYear}–{totals.lastYear}
              </dd>
            </div>
            <div>
              <dt>Median fire</dt>
              <dd>{formatHa(target.median)}</dd>
            </div>
          </dl>
          <p className="hero-hint">Drag the globe. Select a region to estimate a fire there.</p>
        </section>

        <Reveal className="leak-section" aria-labelledby="leak-title">
          <div className="section-intro">
            <h2 id="leak-title">A high score was easy. It would have been fake.</h2>
            <p>
              The columns that predict burned area best are only known after a fire: its severity, its emissions, the evacuations. The audit gave every one of
              the {totals.columns} columns a single role, and the model may only use six of them.
            </p>
          </div>
          <LeakScanner />
          <dl className="facts-strip">
            <div className="fact-item fact-skew">
              <dt>Skew of burned area, before and after a log transform</dt>
              <dd>
                <span className="fact-number">
                  {target.skewRaw.toFixed(1)}
                  <Icon name="arrow" size={26} />
                  {target.skewLog.toFixed(2)}
                </span>
                <span className="fact-note">The largest 1 % of fires hold {formatPct(target.top1Share)} of all burned area, so PYRA models log(1 + area).</span>
                <LogHistogram compact />
              </dd>
            </div>
            <div className="fact-item">
              <dt>of severity labels follow an exact rule on the answer</dt>
              <dd>
                <span className="fact-number">100 %</span>
                <span className="fact-note">Severity, emissions and evacuations are derived from burned area. Using them would leak the target.</span>
              </dd>
            </div>
            <div className="fact-item">
              <dt>fires are dated after the file itself was written</dt>
              <dd>
                <span className="fact-number">300</span>
                <span className="fact-note">With an ENSO index that is a sine wave and satellites used before launch, this points to generated data.</span>
              </dd>
            </div>
          </dl>
        </Reveal>

        <Reveal className="track-section" aria-labelledby="track-title">
          <div className="section-intro">
            <h2 id="track-title">From raw file to an estimate</h2>
            <p>Each stage is built and checked before the next one starts. This is where the project stands today.</p>
          </div>
          <ol className="track">
            {pipeline.map((p, i) => (
              <li key={p.step} className={`track-step track-${p.state}`} style={{ "--i": i } as CSSProperties}>
                <span className="track-node" aria-hidden="true">
                  {p.state === "done" ? <Icon name="check" size={14} /> : <i />}
                </span>
                <span className="track-index">{String(i + 1).padStart(2, "0")}</span>
                <strong>{p.step}</strong>
                <span className="track-detail">{p.detail}</span>
                <span className="track-state">{stateText[p.state]}</span>
              </li>
            ))}
          </ol>
        </Reveal>

        <Reveal className="verdict-section" aria-labelledby="verdict-title">
          <div className="section-intro">
            <h2 id="verdict-title">An estimate, not a forecast.</h2>
          </div>
          <div className="verdict">
            <article className="verdict-panel verdict-yes">
              <h3>PYRA estimates</h3>
              <ul>
                <li>
                  <Icon name="check" size={18} />
                  <span>
                    How large a fire could grow, <em>given that one starts</em>
                  </span>
                </li>
                <li>
                  <Icon name="check" size={18} />
                  <span>A median in hectares, with a range, because single numbers hide how uncertain this is</span>
                </li>
                <li>
                  <Icon name="check" size={18} />
                  <span>Using only place, season, climate and vegetation</span>
                </li>
              </ul>
            </article>
            <article className="verdict-panel verdict-no">
              <h3>PYRA does not</h3>
              <ul>
                <li>
                  <Icon name="minus" size={18} />
                  <span>Say whether a fire will start. The data has no fire-free days to learn from</span>
                </li>
                <li>
                  <Icon name="minus" size={18} />
                  <span>Forecast real fires. The dataset is very likely synthetic</span>
                </li>
                <li>
                  <Icon name="minus" size={18} />
                  <span>Use weather or drought values whose timing nobody can verify</span>
                </li>
              </ul>
            </article>
          </div>
        </Reveal>
      </main>

      <CanopyFooter
        bottom={
          <>
            <span>© 2026 PYRA, Forest Intelligence. An academic project, not a forecast.</span>
            <a href="#top" className="footer-top">
              Back to top
            </a>
          </>
        }
      >
        <div className="footer-brand">
          <Wordmark withTagline />
          <p>Estimates how large a wildfire could grow if one starts, from what is known before ignition.</p>
          <Credits />
        </div>
        <nav className="footer-col" aria-label="Explore">
          <h2>Explore</h2>
          <Link href="/dashboard">Overview</Link>
          <Link href="/dashboard/seasons">Seasons &amp; history</Link>
          <Link href="/dashboard/audit">Data audit</Link>
        </nav>
        <nav className="footer-col" aria-label="Model">
          <h2>Model</h2>
          <Link href="/dashboard/estimator">Estimator</Link>
          <Link href="/dashboard/model">Model card</Link>
        </nav>
        <div className="footer-col">
          <h2>Status</h2>
          <dl className="footer-status">
            <div>
              <dt>Dataset</dt>
              <dd>
                <StatusChip kind="real">Audited</StatusChip>
                <code title={stats.source.sha256}>{stats.source.sha256.slice(0, 12)}</code>
              </dd>
            </div>
            <div>
              <dt>Model</dt>
              <dd>
                <StatusChip kind="pending" />
              </dd>
            </div>
          </dl>
        </div>
      </CanopyFooter>
    </>
  );
}

/** "Designed and built by …" with profile links. Filled in from src/config/site.ts; hidden while empty. */
function Credits() {
  const { name, github, linkedin, repo } = site.author;
  if (!name && !github && !linkedin && !repo) return null;
  const links = [
    { href: github, label: "GitHub", icon: "github" as const },
    { href: linkedin, label: "LinkedIn", icon: "linkedin" as const },
  ].filter((l) => l.href);
  return (
    <div className="credits">
      {name && (
        <p>
          Designed and built by <strong>{name}</strong>
        </p>
      )}
      <div className="credits-links">
        {links.map((l) => (
          <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" className="icon-button" aria-label={`${name || "Author"} on ${l.label}`}>
            <Icon name={l.icon} size={18} />
          </a>
        ))}
        {repo && (
          <a href={repo} target="_blank" rel="noopener noreferrer" className="credits-repo">
            Source code
          </a>
        )}
      </div>
    </div>
  );
}
