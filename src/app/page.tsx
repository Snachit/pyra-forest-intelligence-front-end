import Link from "next/link";
import { LogHistogram } from "@/components/charts/charts";
import { Icon } from "@/components/hud/icon";
import { StatusChip, Wordmark } from "@/components/hud/hud";
import { HeroGlobe } from "@/components/landing/hero-globe";
import { CanopyFooter } from "@/components/landing/canopy-footer";
import { site } from "@/config/site";
import { IgniteButton } from "@/components/hud/ignite-button";
import { formatHa, formatInt, formatPct } from "@/lib/format";
import { stats } from "@/lib/stats";

const { totals, target } = stats;

const pipeline = [
  { step: "Raw file", detail: `${formatInt(totals.events)} fires, ${totals.columns} columns, read-only`, state: "done" },
  { step: "Audit", detail: "Leakage and provenance checked, both reports written", state: "done" },
  { step: "Feature policy", detail: "Only what is known before ignition", state: "done" },
  { step: "Time-based split", detail: "Train 2001–20, validate 2021–22, test 2023–26", state: "done" },
  { step: "Models", detail: "Baselines, linear, random forest, XGBoost", state: "next" },
  { step: "API", detail: "FastAPI serving the saved pipeline", state: "pending" },
  { step: "Dashboard", detail: "Real data now, live estimates once the API runs", state: "ready" },
] as const;

const stateText = { done: "Done", next: "In progress", pending: "Not started", ready: "Waiting for API" } as const;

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

        <section className="finding" aria-labelledby="finding-title">
          <div className="finding-intro">
            <h2 id="finding-title">A high score was easy. It would have been fake.</h2>
            <p>
              The columns that predict burned area best are only known after a fire: its severity, its emissions, the evacuations. PYRA removes them, validates on
              later years only, and reports the honest result, even when it is modest.
            </p>
          </div>

          <div className="finding-grid">
            <article className="fact fact-wide">
              <div className="fact-figure">
                <span>{target.skewRaw.toFixed(1)}</span>
                <span className="fact-arrow" aria-hidden="true">
                  <Icon name="arrow" size={28} />
                </span>
                <span>{target.skewLog.toFixed(2)}</span>
              </div>
              <h3>Skew of burned area, before and after a log transform</h3>
              <p>
                The largest 1 % of fires hold {formatPct(target.top1Share)} of all burned area. PYRA models log(1 + area), which turns a wall of tiny values and a
                long tail into a near bell curve.
              </p>
              <LogHistogram compact />
            </article>

            <article className="fact">
              <div className="fact-figure">100 %</div>
              <h3>of severity labels follow an exact rule on the answer</h3>
              <p>Severity, emissions and evacuations are derived from burned area. Using them would leak the target, so they are excluded.</p>
            </article>

            <article className="fact">
              <div className="fact-figure">300</div>
              <h3>fires are dated after the file itself was written</h3>
              <p>With an ENSO index that is a sine wave and satellites used before launch, this points to generated data. Results show method, not real-world skill.</p>
            </article>
          </div>
        </section>

        <section className="pipeline" aria-labelledby="pipeline-title">
          <div className="pipeline-intro">
            <h2 id="pipeline-title">From raw file to an estimate</h2>
            <p>Each stage is built and checked before the next one starts. This is where the project stands today.</p>
          </div>
          <ol className="pipeline-track">
            {pipeline.map((p, i) => (
              <li key={p.step} className={`pipeline-step pipeline-${p.state}`}>
                <span className="pipeline-index">{i + 1}</span>
                <strong>{p.step}</strong>
                <span className="pipeline-detail">{p.detail}</span>
                <span className="pipeline-state">{stateText[p.state]}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="scope" aria-labelledby="scope-title">
          <h2 id="scope-title" className="sr-only">
            What PYRA does and does not do
          </h2>
          <div className="scope-col">
            <h3>PYRA estimates</h3>
            <ul>
              <li>
                <Icon name="check" size={16} />
                <span>How large a fire could grow, <em>given that one starts</em></span>
              </li>
              <li>
                <Icon name="check" size={16} />
                <span>A median in hectares, with a range, because single numbers hide how uncertain this is</span>
              </li>
              <li>
                <Icon name="check" size={16} />
                <span>Using only place, season, climate and vegetation</span>
              </li>
            </ul>
          </div>
          <div className="scope-col scope-not">
            <h3>PYRA does not</h3>
            <ul>
              <li>
                <Icon name="minus" size={16} />
                <span>Say whether a fire will start. The data has no fire-free days to learn from</span>
              </li>
              <li>
                <Icon name="minus" size={16} />
                <span>Forecast real fires. The dataset is very likely synthetic</span>
              </li>
              <li>
                <Icon name="minus" size={16} />
                <span>Use weather or drought values whose timing nobody can verify</span>
              </li>
            </ul>
          </div>
        </section>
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
