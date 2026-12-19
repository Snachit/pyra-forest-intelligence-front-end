"use client";

/**
 * The estimator: builds a PredictRequest from pre-fire inputs only and asks the
 * client for an estimate. The client answers with the trained model when the
 * API is up, otherwise with the regional baseline, and says which one it was.
 */
import { useState, useTransition } from "react";
import { SizeScale } from "@/components/charts/charts";
import { Globe } from "@/components/globe/globe";
import { Icon } from "@/components/hud/icon";
import { Panel } from "@/components/hud/hud";
import { IgniteButton } from "@/components/hud/ignite-button";
import { estimate } from "@/lib/api/client";
import type { Estimate, PredictRequest } from "@/lib/api/contract";
import { formatHa, formatMonths } from "@/lib/format";
import { MONTHS_LONG, MONTHS_SHORT, regionsById, stats, type Region } from "@/lib/stats";

const sortedRegions = [...stats.regions].sort((a, b) => a.name.localeCompare(b.name));

function peakMonth(region: Region): number {
  return region.monthCounts.indexOf(Math.max(...region.monthCounts)) + 1;
}

/**
 * The model only uses the day of the year, never the year itself, so the default
 * date sits in the first season after the dataset ends: the region's busiest month.
 * (A fixed year also keeps the page prerenderable; `new Date()` is not allowed there.)
 */
const DEFAULT_YEAR = stats.totals.lastYear + 1;

function defaultDate(region: Region): string {
  return `${DEFAULT_YEAR}-${String(peakMonth(region)).padStart(2, "0")}-15`;
}

type Inputs = { regionId: string; date: string; latitude: string; longitude: string };

function inputsFor(region: Region, date?: string): Inputs {
  return { regionId: region.id, date: date ?? defaultDate(region), latitude: region.latitude.toFixed(2), longitude: region.longitude.toFixed(2) };
}

export function Estimator({ initialRegionId }: { initialRegionId: string }) {
  const [inputs, setInputs] = useState<Inputs>(() => inputsFor(regionsById.get(initialRegionId)!));
  const [dateTouched, setDateTouched] = useState(false);
  const [result, setResult] = useState<{ estimate: Estimate; request: PredictRequest; region: Region } | null>(null);
  const [pending, startTransition] = useTransition();

  const region = regionsById.get(inputs.regionId)!;
  const month = Number(inputs.date.slice(5, 7));
  const lat = Number(inputs.latitude);
  const lon = Number(inputs.longitude);
  const latValid = inputs.latitude !== "" && Number.isFinite(lat) && lat >= -90 && lat <= 90;
  const lonValid = inputs.longitude !== "" && Number.isFinite(lon) && lon >= -180 && lon <= 180;
  const dateValid = /^\d{4}-\d{2}-\d{2}$/.test(inputs.date);
  const valid = latValid && lonValid && dateValid;
  const outOfSeason = dateValid && !region.fireSeasonMonths.includes(month);

  function selectRegion(id: string) {
    const next = regionsById.get(id);
    if (!next) return;
    setInputs(inputsFor(next, dateTouched ? inputs.date : undefined));
    setResult(null);
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!valid) return;
    const request: PredictRequest = {
      date: inputs.date,
      latitude: lat,
      longitude: lon,
      continent: region.continent,
      climate_zone: region.climateZone,
      vegetation_type: region.vegetationType,
    };
    startTransition(async () => {
      const answer = await estimate(request, region);
      setResult({ estimate: answer, request, region });
    });
  }

  return (
    <div className="estimator">
      <div className="estimator-inputs">
        <Panel className="picker" title="Choose a place" note="Select a region on the globe or in the list. Climate and vegetation come with it.">
          <Globe className="picker-globe" regions={stats.regions} selectedId={inputs.regionId} onSelect={selectRegion} distance={4.6} autoRotate={false} />
        </Panel>

        <Panel title="Inputs">
          <form className="form" onSubmit={submit} noValidate>
            <label className="field">
              <span>Region</span>
              <select value={inputs.regionId} onChange={(e) => selectRegion(e.target.value)}>
                {sortedRegions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}, {r.country}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Date</span>
              <input
                type="date"
                value={inputs.date}
                onChange={(e) => {
                  setDateTouched(true);
                  setInputs({ ...inputs, date: e.target.value });
                }}
                required
              />
              <small className="field-hint">Fire season here: {formatMonths(region.fireSeasonMonths, MONTHS_SHORT)}</small>
            </label>

            <div className="field-pair">
              <label className="field">
                <span>Latitude</span>
                <input inputMode="decimal" value={inputs.latitude} onChange={(e) => setInputs({ ...inputs, latitude: e.target.value })} aria-invalid={!latValid} />
                {!latValid && <small className="field-error">Enter a number between −90 and 90.</small>}
              </label>
              <label className="field">
                <span>Longitude</span>
                <input inputMode="decimal" value={inputs.longitude} onChange={(e) => setInputs({ ...inputs, longitude: e.target.value })} aria-invalid={!lonValid} />
                {!lonValid && <small className="field-error">Enter a number between −180 and 180.</small>}
              </label>
            </div>

            <dl className="derived">
              <div>
                <dt>Continent</dt>
                <dd>{region.continent}</dd>
              </div>
              <div>
                <dt>Climate zone</dt>
                <dd>{region.climateZone}</dd>
              </div>
              <div>
                <dt>Vegetation</dt>
                <dd>{region.vegetationType}</dd>
              </div>
              <div>
                <dt>Hemisphere</dt>
                <dd>{latValid ? (lat >= 0 ? "Northern" : "Southern") : "—"}</dd>
              </div>
            </dl>

            {outOfSeason && (
              <p className="notice" role="status">
                <Icon name="alert" size={16} />
                No fires were recorded in {region.name} in {MONTHS_LONG[month - 1]}. An estimate for this date is an extrapolation.
              </p>
            )}

            <IgniteButton type="submit" block disabled={!valid || pending}>
              {pending ? "Estimating…" : "Estimate burned area"}
            </IgniteButton>
          </form>
        </Panel>
      </div>

      <Result result={result} region={region} pending={pending} />
    </div>
  );
}

function Result({ result, region, pending }: { result: { estimate: Estimate; request: PredictRequest; region: Region } | null; region: Region; pending: boolean }) {
  if (!result || result.region.id !== region.id) {
    return (
      <Panel instrument className="result result-empty" title="Estimate">
        <div className="result-empty-body">
          <Icon name="target" size={28} />
          <p>{pending ? "Asking for an estimate…" : `Set the inputs for ${region.name} and press Estimate burned area.`}</p>
        </div>
        <p className="disclaimer">Estimates are conditional on a fire occurring. The dataset is synthetic. This is not a forecast.</p>
      </Panel>
    );
  }

  const { estimate: e, request } = result;
  const isModel = e.source === "model";
  return (
    <Panel instrument className="result" title="Estimate" status={isModel ? "live" : "baseline"}>
      <div className="result-figure" aria-live="polite">
        <span className="result-label">If a fire starts in {region.name}, its median size is about</span>
        <strong>{formatHa(e.estimated_median_ha)}</strong>
        {e.interval_ha && (
          <span className="result-range">
            {isModel ? "Likely range" : "Half of past fires here burned"} {formatHa(e.interval_ha[0], false)} to {formatHa(e.interval_ha[1])}
          </span>
        )}
      </div>

      <div className="result-scale">
        <h3>Against this region&apos;s recorded fires</h3>
        <SizeScale region={region} estimate={{ median: e.estimated_median_ha, interval: e.interval_ha }} />
        <p className="legend">
          <span>
            <i className="swatch swatch-box" /> Middle half of past fires
          </span>
          <span>
            <i className="swatch swatch-whisker" /> 10th to 90th percentile
          </span>
          <span>
            <i className="swatch swatch-estimate" /> This estimate
          </span>
        </p>
      </div>

      {!isModel && (
        <p className="notice notice-quiet">
          <Icon name="info" size={16} />
          The trained model is not connected yet, so this is the region&apos;s historical median. It ignores the date and exact location. The model will use both.
        </p>
      )}

      <details className="request">
        <summary>Request sent to the model</summary>
        <pre>{JSON.stringify(request, null, 2)}</pre>
      </details>

      <p className="disclaimer">{e.disclaimer}</p>
    </Panel>
  );
}
