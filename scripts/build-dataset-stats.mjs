#!/usr/bin/env node
/**
 * PYRA dashboard: build static dataset statistics.
 *
 * What it does
 *   Reads the event-level CSV (read-only) and writes descriptive statistics to
 *   src/data/dataset-stats.json. The dashboard shows these real numbers while
 *   the ML backend is not available yet.
 *
 * Why
 *   The UI must never invent numbers. Everything descriptive (counts,
 *   distributions, seasons, splits) comes from this file. Everything that
 *   needs a trained model stays "pending" until the FastAPI backend answers.
 *
 * How
 *   No dependencies, no ML. Paths are resolved from this file, not from the
 *   working directory. Override the CSV location with PYRA_DATA_PATH.
 *
 * Run:  npm run data:stats
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const FRONTEND_ROOT = resolve(HERE, "..");
const DEFAULT_CSV = resolve(FRONTEND_ROOT, "../PYRA — Forest Intelligence Backend/Data/wildfire_events.csv");
const CSV_PATH = process.env.PYRA_DATA_PATH ? resolve(process.env.PYRA_DATA_PATH) : DEFAULT_CSV;
const OUT_PATH = resolve(FRONTEND_ROOT, "src/data/dataset-stats.json");

// Decisions from docs/workmap.md (backend). Keep in sync with the backend config.
const FUTURE_CUTOFF = "2026-12-18"; // D6: events dated after this are excluded from every split
const SPLITS = [
  { name: "train", label: "Training", from: 2001, to: 2020 },
  { name: "validation", label: "Validation", from: 2021, to: 2022 },
  { name: "test", label: "Test", from: 2023, to: 2026 },
];

if (!existsSync(CSV_PATH)) {
  console.error(`Dataset not found at:\n  ${CSV_PATH}\nSet PYRA_DATA_PATH to the location of wildfire_events.csv.`);
  process.exit(1);
}

// ---------- load ----------
const buffer = readFileSync(CSV_PATH);
const sha256 = createHash("sha256").update(buffer).digest("hex");
const [headerLine, ...lines] = buffer.toString("utf8").trim().split(/\r?\n/);
const header = headerLine.split(",");
const col = Object.fromEntries(header.map((name, i) => [name, i]));
const rows = lines.map((line) => line.split(","));
if (rows.some((r) => r.length !== header.length)) throw new Error("Unexpected column count: the CSV may contain quoted commas.");

const num = (r, name) => Number(r[col[name]]);
const str = (r, name) => r[col[name]];

// ---------- helpers ----------
const sorted = (xs) => [...xs].sort((a, b) => a - b);
/** Linear-interpolated quantile (same definition as pandas' default). */
function quantile(sortedXs, q) {
  const pos = (sortedXs.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sortedXs[lo] + (sortedXs[hi] - sortedXs[lo]) * (pos - lo);
}
const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;
/** Adjusted Fisher-Pearson skewness (same as pandas .skew()). */
function skew(xs) {
  const n = xs.length;
  const m = mean(xs);
  let m2 = 0;
  let m3 = 0;
  for (const x of xs) {
    const d = x - m;
    m2 += d * d;
    m3 += d * d * d;
  }
  m2 /= n;
  m3 /= n;
  return (m3 / m2 ** 1.5) * (Math.sqrt(n * (n - 1)) / (n - 2));
}
const round = (x, digits = 2) => Math.round(x * 10 ** digits) / 10 ** digits;
const sizeSummary = (areas) => {
  const s = sorted(areas);
  return {
    p10: round(quantile(s, 0.1)),
    p25: round(quantile(s, 0.25)),
    median: round(quantile(s, 0.5)),
    p75: round(quantile(s, 0.75)),
    p90: round(quantile(s, 0.9)),
  };
};

// ---------- totals ----------
const areas = rows.map((r) => num(r, "burn_area_hectares"));
const logAreas = areas.map((a) => Math.log1p(a));
const areasSorted = sorted(areas);
const dates = rows.map((r) => str(r, "date")).sort();
const top1Count = Math.floor(rows.length * 0.01);
const totalArea = areas.reduce((s, a) => s + a, 0);
const top1Area = areasSorted.slice(-top1Count).reduce((s, a) => s + a, 0);
const futureRows = rows.filter((r) => str(r, "date") > FUTURE_CUTOFF);

// ---------- regions ----------
const regionMap = new Map();
for (const r of rows) {
  const id = str(r, "region_id");
  if (!regionMap.has(id)) {
    regionMap.set(id, {
      id,
      name: str(r, "region_name"),
      country: str(r, "country"),
      continent: str(r, "continent"),
      climateZone: str(r, "climate_zone"),
      vegetationType: str(r, "vegetation_type"),
      lats: [],
      lons: [],
      areas: [],
      months: new Set(),
      monthCounts: Array(12).fill(0),
    });
  }
  const g = regionMap.get(id);
  g.lats.push(num(r, "latitude"));
  g.lons.push(num(r, "longitude"));
  g.areas.push(num(r, "burn_area_hectares"));
  const m = num(r, "month");
  g.months.add(m);
  g.monthCounts[m - 1] += 1;
}
const regions = [...regionMap.values()]
  .map((g) => ({
    id: g.id,
    name: g.name,
    country: g.country,
    continent: g.continent,
    climateZone: g.climateZone,
    vegetationType: g.vegetationType,
    latitude: round(mean(g.lats), 3),
    longitude: round(mean(g.lons), 3),
    events: g.areas.length,
    fireSeasonMonths: [...g.months].sort((a, b) => a - b),
    monthCounts: g.monthCounts,
    burnArea: sizeSummary(g.areas),
  }))
  .sort((a, b) => a.name.localeCompare(b.name));

// ---------- by year ----------
const years = [...new Set(rows.map((r) => num(r, "year")))].sort((a, b) => a - b);
const byYear = years.map((year) => {
  const yr = rows.filter((r) => num(r, "year") === year);
  const a = yr.map((r) => num(r, "burn_area_hectares"));
  return {
    year,
    events: yr.length,
    totalHa: Math.round(a.reduce((s, x) => s + x, 0)),
    medianHa: round(quantile(sorted(a), 0.5)),
    anomalyShare: round(yr.filter((r) => num(r, "climate_anomaly_year") === 1).length / yr.length, 3),
  };
});

// ---------- by month ----------
const byMonth = Array.from({ length: 12 }, (_, i) => {
  const mr = rows.filter((r) => num(r, "month") === i + 1);
  const a = mr.map((r) => num(r, "burn_area_hectares"));
  return { month: i + 1, events: mr.length, medianHa: mr.length ? round(quantile(sorted(a), 0.5)) : null };
});

// ---------- target distribution ----------
const LOG_BIN = 0.5;
const logMax = Math.ceil(Math.max(...logAreas) / LOG_BIN) * LOG_BIN;
const logHistogram = [];
for (let lo = 0; lo < logMax; lo += LOG_BIN) {
  const hi = lo + LOG_BIN;
  logHistogram.push({ from: lo, to: hi, count: logAreas.filter((x) => x >= lo && x < hi).length });
}
const RAW_BIN = 20000;
const RAW_LIMIT = 400000;
const rawHistogram = [];
for (let lo = 0; lo < RAW_LIMIT; lo += RAW_BIN) {
  rawHistogram.push({ from: lo, to: lo + RAW_BIN, count: areas.filter((x) => x >= lo && x < lo + RAW_BIN).length });
}

// Finer raw bins for the landing skew chart: same bar count as the log view
// (33 bins of log1p ≥ 1), so the two views can morph bar for bar.
const RAW_FINE_BIN = 10000;
const RAW_FINE_LIMIT = 330000;
const rawFine = [];
for (let lo = 0; lo < RAW_FINE_LIMIT; lo += RAW_FINE_BIN) {
  rawFine.push({ from: lo, to: lo + RAW_FINE_BIN, count: areas.filter((x) => x >= lo && x < lo + RAW_FINE_BIN).length });
}

// ---------- severity rule (reports/dataset_audit.md §5.3) ----------
// severity = max(class(area; 1k/10k/50k ha), class(FRP; 200/800/2,000 MW))
const LEVELS = ["Low", "Moderate", "High", "Extreme"];
const levelOf = (x, [a, b, c]) => (x >= c ? 3 : x >= b ? 2 : x >= a ? 1 : 0);
const severityMatches = rows.filter(
  (r) => LEVELS[Math.max(levelOf(num(r, "burn_area_hectares"), [1e3, 1e4, 5e4]), levelOf(num(r, "fire_radiative_power_mw"), [200, 800, 2000]))] === str(r, "severity"),
).length;

// ---------- events after the file's own stored write time ----------
// reports/dataset_provenance.md: both CSVs carry a stored time of 2026-05-31 09:31:28 UTC.
const FILE_WRITTEN = "2026-05-31";
const year2026ByMonth = Array.from({ length: 12 }, (_, i) => {
  const ym = `2026-${String(i + 1).padStart(2, "0")}`;
  const inMonth = rows.filter((r) => str(r, "date").startsWith(ym));
  return { month: i + 1, events: inMonth.length, afterFileWritten: inMonth.filter((r) => str(r, "date") > FILE_WRITTEN).length };
});

// ---------- splits ----------
const kept = rows.filter((r) => str(r, "date") <= FUTURE_CUTOFF);
const splits = SPLITS.map((s) => {
  const inRange = (r) => num(r, "year") >= s.from && num(r, "year") <= s.to;
  const all = rows.filter(inRange);
  const used = kept.filter(inRange);
  return {
    ...s,
    eventsBeforeExclusion: all.length,
    events: used.length,
    anomalyShare: round(used.filter((r) => num(r, "climate_anomaly_year") === 1).length / used.length, 3),
  };
});

// ---------- write ----------
const stats = {
  generatedAt: new Date().toISOString(),
  source: {
    file: "wildfire_events.csv",
    sha256,
    bytes: buffer.length,
    note: "Synthetic teaching dataset of unverified provenance (see reports/dataset_provenance.md).",
  },
  totals: {
    events: rows.length,
    columns: header.length,
    regions: regions.length,
    countries: new Set(rows.map((r) => str(r, "country"))).size,
    continents: new Set(rows.map((r) => str(r, "continent"))).size,
    firstYear: years[0],
    lastYear: years.at(-1),
    firstDate: dates[0],
    lastDate: dates.at(-1),
  },
  target: {
    name: "burn_area_hectares",
    min: round(areasSorted[0]),
    max: round(areasSorted.at(-1)),
    mean: round(mean(areas)),
    median: round(quantile(areasSorted, 0.5)),
    quantiles: Object.fromEntries(
      [0.01, 0.1, 0.25, 0.5, 0.75, 0.9, 0.99, 0.999].map((q) => [String(q), round(quantile(areasSorted, q))]),
    ),
    skewRaw: round(skew(areas)),
    skewLog: round(skew(logAreas)),
    top1Count,
    top1Share: round(top1Area / totalArea, 3),
    over1MHa: areas.filter((a) => a > 1e6).length,
    over10MHa: areas.filter((a) => a > 1e7).length,
    logHistogram,
    rawHistogram: { binHa: RAW_BIN, limitHa: RAW_LIMIT, bins: rawHistogram, beyondLimit: areas.filter((a) => a >= RAW_LIMIT).length },
    rawFine: { binHa: RAW_FINE_BIN, limitHa: RAW_FINE_LIMIT, bins: rawFine, beyondLimit: areas.filter((a) => a >= RAW_FINE_LIMIT).length },
  },
  severityRule: { matches: severityMatches, rows: rows.length },
  fileWrittenDate: FILE_WRITTEN,
  year2026ByMonth,
  futureCutoff: FUTURE_CUTOFF,
  futureDatedEvents: futureRows.length,
  splits,
  byYear,
  byMonth,
  regions,
};

mkdirSync(dirname(OUT_PATH), { recursive: true });
writeFileSync(OUT_PATH, JSON.stringify(stats, null, 2) + "\n");

console.log(`Read     ${CSV_PATH}`);
console.log(`SHA-256  ${sha256}`);
console.log(`Events   ${rows.length} · regions ${regions.length} · ${years[0]}–${years.at(-1)}`);
console.log(`Skew     raw ${stats.target.skewRaw} → log1p ${stats.target.skewLog} · top 1 % share ${stats.target.top1Share}`);
console.log(`Splits   ${splits.map((s) => `${s.name} ${s.events} (of ${s.eventsBeforeExclusion})`).join(" · ")}`);
console.log(`Future   ${futureRows.length} events after ${FUTURE_CUTOFF} excluded`);
console.log(`Severity rule matches ${severityMatches} of ${rows.length} rows`);
console.log(`After    ${FILE_WRITTEN}: ${year2026ByMonth.reduce((n, m) => n + m.afterFileWritten, 0)} events`);
console.log(`Wrote    ${OUT_PATH}`);
