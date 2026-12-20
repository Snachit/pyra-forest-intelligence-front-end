#!/usr/bin/env node
/**
 * Copies the backend's experiment and evaluation results into the dashboard.
 *
 *   npm run data:backend
 *
 * The API serves the model card (GET /model/info), but not the one-off
 * experiment runs. Those are files the backend writes under runs/<run id>/.
 * This script reads the latest run of each kind and writes
 * src/data/backend-results.json, so the Audit and Model pages show the
 * measured numbers, with the run they came from.
 *
 * Re-run it after re-running the backend's experiments or final evaluation.
 *
 * Backend folder: PYRA_BACKEND_DIR, default ../PYRA — Forest Intelligence Backend
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const backend = resolve(root, process.env.PYRA_BACKEND_DIR ?? "../PYRA — Forest Intelligence Backend");
const runsDir = join(backend, "runs");
if (!existsSync(runsDir)) {
  console.error(`No runs folder at ${runsDir}. Set PYRA_BACKEND_DIR to the backend folder.`);
  process.exit(1);
}

/** The newest run of one kind: run ids start with a sortable timestamp. */
function latestRun(kind) {
  const ids = readdirSync(runsDir).filter((d) => d.endsWith(`_${kind}`)).sort();
  if (!ids.length) throw new Error(`No ${kind} run in ${runsDir}`);
  const id = ids.at(-1);
  return { id, dir: join(runsDir, id), meta: JSON.parse(readFileSync(join(runsDir, id, "run.json"), "utf8")) };
}

/** Minimal CSV reader: quoted fields may contain commas. */
function readCsv(file) {
  const rows = readFileSync(file, "utf8")
    .trim()
    .split(/\r?\n/)
    .map((line) => {
      const cells = [];
      let cell = "";
      let quoted = false;
      for (const ch of line) {
        if (ch === '"') quoted = !quoted;
        else if (ch === "," && !quoted) {
          cells.push(cell);
          cell = "";
        } else cell += ch;
      }
      cells.push(cell);
      return cells;
    });
  const [header, ...body] = rows;
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i]])));
}

const num = (s) => (s === undefined || s === "" || s === "–" ? null : Number(s));
const round = (n, d = 4) => (n === null ? null : Math.round(n * 10 ** d) / 10 ** d);

// --- experiments: leakage ladder, random split, add-on features ---------------
const experiments = latestRun("experiments");
const leakageLadder = readCsv(join(experiments.dir, "leakage_ladder.csv")).map((r) => ({
  step: r.step,
  inputs: Number(r.inputs),
  rmseLog: round(num(r.rmse_log)),
  r2Log: round(num(r.r2_log)),
}));
const randomSplit = readCsv(join(experiments.dir, "split_comparison.csv")).map((r) => ({
  evaluation: r.evaluation,
  tunedWith: r["tuned with"],
  rmseLog: round(num(r.rmse_log)),
  r2Log: round(num(r.r2_log)),
}));
const addOns = readCsv(join(experiments.dir, "add_on_features.csv")).map((r) => {
  const interval = r["95 % interval"].match(/\[([-+\d.]+),\s*([-+\d.]+)\]/);
  return {
    model: r.model,
    inputs: r.inputs,
    rmseLog: round(num(r.rmse_log)),
    r2Log: round(num(r.r2_log)),
    diffVsCore: num(r["diff vs core"]),
    ciLow: interval ? Number(interval[1]) : null,
    ciHigh: interval ? Number(interval[2]) : null,
    significant: r["significant gain"] === "yes",
  };
});

// --- final evaluation: size-class confusion matrix on the test years ----------
const final = latestRun("final_evaluation");
const confusionRows = readCsv(join(final.dir, "confusion_test.csv"));
const classes = Object.keys(confusionRows[0]).filter((k) => k !== "actual");
const matrix = confusionRows.map((r) => classes.map((c) => Number(r[c])));
const total = matrix.flat().reduce((a, b) => a + b, 0);
const rowTotals = matrix.map((row) => row.reduce((a, b) => a + b, 0));
const exact = matrix.reduce((s, row, i) => s + row[i], 0) / total;
const withinOne = matrix.reduce((s, row, i) => s + row.reduce((t, v, j) => t + (Math.abs(i - j) <= 1 ? v : 0), 0), 0) / total;
const predicted = classes.filter((_, j) => matrix.some((row) => row[j] > 0)).length;
// The baseline predicts one typical size for every fire; that size is in the
// Medium class (index 1), so its rates follow from the row totals. These match
// the backend's reports/final_evaluation.md (37.3 % and 77.3 %).
const BASELINE_CLASS = 1;
const baseline = {
  predictedClass: BASELINE_CLASS,
  exactRate: round(rowTotals[BASELINE_CLASS] / total),
  withinOneRate: round(rowTotals.filter((_, i) => Math.abs(i - BASELINE_CLASS) <= 1).reduce((a, b) => a + b, 0) / total),
};

const out = {
  source: {
    experimentsRun: experiments.id,
    finalEvaluationRun: final.id,
    dataSha256: experiments.meta.data_sha256,
    validationYears: experiments.meta.params?.validation_years ?? null,
  },
  leakageLadder,
  randomSplit,
  addOns,
  sizeClasses: { classes, matrix, rowTotals, total, exactRate: round(exact), withinOneRate: round(withinOne), classesEverPredicted: predicted, baseline },
};

const file = join(root, "src/data/backend-results.json");
writeFileSync(file, JSON.stringify(out, null, 2) + "\n");
console.log(`Wrote ${file}`);
console.log(`  experiments: ${experiments.id} (${leakageLadder.length} ladder steps, ${addOns.length} add-on rows)`);
console.log(`  final evaluation: ${final.id} (exact ${(exact * 100).toFixed(1)} %, within one ${(withinOne * 100).toFixed(1)} %, ${predicted} classes predicted)`);
