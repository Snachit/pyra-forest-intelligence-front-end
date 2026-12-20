"use client";

/**
 * The estimator: builds a PredictRequest from pre-fire inputs only and asks the
 * client for an estimate. The client answers with the trained model when the
 * API is up, otherwise with a regional baseline, and says which one it was.
 *
 * Any place can be estimated, not only the dataset's 42 regions:
 * - click anywhere on the globe, or type a latitude and longitude;
 * - continent, climate zone and vegetation are prefilled from the nearest known
 *   region and can be changed to any value the model knows;
 * - the 42 regions stay as presets.
 * The result says how far the point is from the nearest known region, and marks
 * it as an extrapolation when it is far from all of them.
 */
import { useEffect, useState, useTransition } from "react";
import { SizeScale } from "@/components/charts/charts";
import { Globe } from "@/components/globe/globe";
import { Icon } from "@/components/hud/icon";
import { Panel, StatusChip } from "@/components/hud/hud";
import { IgniteButton } from "@/components/hud/ignite-button";
import { estimate, fetchModelInfo } from "@/lib/api/client";
import type { Estimate, PredictRequest } from "@/lib/api/contract";
import { formatHa, formatInt, formatLatLon, formatMonths } from "@/lib/format";
import { EXTRAPOLATION_KM, nearestRegion } from "@/lib/geo";
import { MONTHS_LONG, MONTHS_SHORT, regionsById, stats, type Region } from "@/lib/stats";

const sortedRegions = [...stats.regions].sort((a, b) => a.name.localeCompare(b.name));

const unique = (values: string[]) => [...new Set(values)].sort((a, b) => a.localeCompare(b));

/** Used until /model/info answers (or when the API is down): the values present in the 42 regions. */
const LOCAL_OPTIONS = {
  continent: unique(stats.regions.map((r) => r.continent)),
  climateZone: unique(stats.regions.map((r) => r.climateZone)),
  vegetationType: unique(stats.regions.map((r) => r.vegetationType)),
};
type Options = typeof LOCAL_OPTIONS;

const CUSTOM = "custom";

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

type Landscape = { continent: string; climateZone: string; vegetationType: string };
type Inputs = Landscape & { date: string; latitude: string; longitude: string };

const landscapeOf = (r: Region): Landscape => ({ continent: r.continent, climateZone: r.climateZone, vegetationType: r.vegetationType });

function inputsFor(region: Region, date?: string): Inputs {
  return {
    date: date ?? defaultDate(region),
    latitude: region.latitude.toFixed(2),
    longitude: region.longitude.toFixed(2),
    ...landscapeOf(region),
  };
}

/** True when the inputs are exactly a region preset (same place and landscape). */
function isPreset(inputs: Inputs, region: Region): boolean {
  return (
    inputs.latitude === region.latitude.toFixed(2) &&
    inputs.longitude === region.longitude.toFixed(2) &&
    inputs.continent === region.continent &&
    inputs.climateZone === region.climateZone &&
    inputs.vegetationType === region.vegetationType
  );
}

type Context = { region: Region; km: number; preset: boolean; lat: number; lon: number };
type ResultState = { estimate: Estimate; request: PredictRequest; context: Context };

export function Estimator({ initialRegionId }: { initialRegionId: string }) {
  const [inputs, setInputs] = useState<Inputs>(() => inputsFor(regionsById.get(initialRegionId)!));
  const [dateTouched, setDateTouched] = useState(false);
  const [landscapeTouched, setLandscapeTouched] = useState(false);
  const [options, setOptions] = useState<Options>(LOCAL_OPTIONS);
  const [result, setResult] = useState<ResultState | null>(null);
  const [pending, startTransition] = useTransition();

  // The full lists of values the model accepts come from the API's input schema.
  useEffect(() => {
    let alive = true;
    fetchModelInfo().then((info) => {
      const schema = info?.input_schema;
      if (!alive || !schema) return;
      const allowed = (name: string, fallback: string[]) => {
        const spec = schema[name];
        return spec && spec.type === "category" ? unique(spec.allowed) : fallback;
      };
      setOptions({
        continent: allowed("continent", LOCAL_OPTIONS.continent),
        climateZone: allowed("climate_zone", LOCAL_OPTIONS.climateZone),
        vegetationType: allowed("vegetation_type", LOCAL_OPTIONS.vegetationType),
      });
    });
    return () => {
      alive = false;
    };
  }, []);

  const month = Number(inputs.date.slice(5, 7));
  const lat = Number(inputs.latitude);
  const lon = Number(inputs.longitude);
  const latValid = inputs.latitude.trim() !== "" && Number.isFinite(lat) && lat >= -90 && lat <= 90;
  const lonValid = inputs.longitude.trim() !== "" && Number.isFinite(lon) && lon >= -180 && lon <= 180;
  const dateValid = /^\d{4}-\d{2}-\d{2}$/.test(inputs.date);
  const landscapeValid = inputs.continent !== "" && inputs.climateZone !== "" && inputs.vegetationType !== "";
  const valid = latValid && lonValid && dateValid && landscapeValid;

  // The nearest known region gives the defaults, the fire season and the comparison.
  const near = latValid && lonValid ? nearestRegion(lat, lon) : null;
  const region = near?.region ?? regionsById.get(initialRegionId)!;
  const preset = near ? isPreset(inputs, near.region) : false;
  const outOfSeason = dateValid && !region.fireSeasonMonths.includes(month);

  /** Move to a new point: the landscape follows the nearest region unless it was set by hand. */
  function moveTo(latitude: string, longitude: string) {
    const la = Number(latitude);
    const lo = Number(longitude);
    const ok = latitude.trim() !== "" && longitude.trim() !== "" && Math.abs(la) <= 90 && Math.abs(lo) <= 180;
    const next: Inputs = { ...inputs, latitude, longitude };
    if (ok) {
      const nearest = nearestRegion(la, lo).region;
      if (!landscapeTouched) Object.assign(next, landscapeOf(nearest));
      if (!dateTouched) next.date = defaultDate(nearest);
    }
    setInputs(next);
  }

  function selectRegion(id: string) {
    const next = regionsById.get(id);
    if (!next) return;
    setInputs(inputsFor(next, dateTouched ? inputs.date : undefined));
    setLandscapeTouched(false);
    setResult(null);
  }

  function pick(la: number, lo: number) {
    moveTo(la.toFixed(2), lo.toFixed(2));
    setResult(null);
  }

  function setLandscape(field: keyof Landscape, value: string) {
    setLandscapeTouched(true);
    setInputs({ ...inputs, [field]: value });
  }

  function resetLandscape() {
    setLandscapeTouched(false);
    setInputs({ ...inputs, ...landscapeOf(region) });
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!valid || !near) return;
    const request: PredictRequest = {
      date: inputs.date,
      latitude: lat,
      longitude: lon,
      continent: inputs.continent,
      climate_zone: inputs.climateZone,
      vegetation_type: inputs.vegetationType,
    };
    const context: Context = { region: near.region, km: near.km, preset, lat, lon };
    startTransition(async () => {
      const answer = await estimate(request, near.region);
      setResult({ estimate: answer, request, context });
    });
  }

  const landscapeFromNearest =
    inputs.continent === region.continent && inputs.climateZone === region.climateZone && inputs.vegetationType === region.vegetationType;

  return (
    <div className="estimator">
      <div className="estimator-inputs">
        <Panel
          className="picker"
          title="Choose a place"
          note="Click anywhere on the globe, or select one of the 42 known regions. The landscape is filled in from the nearest known region."
        >
          <Globe
            className="picker-globe"
            regions={stats.regions}
            selectedId={preset ? region.id : null}
            onSelect={selectRegion}
            onPick={pick}
            pin={!preset && near ? [lat, lon] : null}
            distance={4.6}
            autoRotate={false}
          />
        </Panel>

        <Panel title="Inputs">
          <form className="form" onSubmit={submit} noValidate>
            <label className="field">
              <span>Start from a known region</span>
              <select value={preset ? region.id : CUSTOM} onChange={(e) => selectRegion(e.target.value)}>
                {!preset && <option value={CUSTOM}>Custom location</option>}
                {sortedRegions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}, {r.country}
                  </option>
                ))}
              </select>
              {!preset && near && (
                <small className="field-hint">
                  Nearest known region: {near.region.name}, {near.region.country} · {formatInt(near.km)} km
                </small>
              )}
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
              <small className="field-hint">
                {preset ? "Fire season here" : `Fire season in ${region.name}`}: {formatMonths(region.fireSeasonMonths, MONTHS_SHORT)}
              </small>
            </label>

            <div className="field-pair">
              <label className="field">
                <span>Latitude</span>
                <input inputMode="decimal" value={inputs.latitude} onChange={(e) => moveTo(e.target.value, inputs.longitude)} aria-invalid={!latValid} />
                {!latValid && <small className="field-error">Enter a number between −90 and 90.</small>}
              </label>
              <label className="field">
                <span>Longitude</span>
                <input inputMode="decimal" value={inputs.longitude} onChange={(e) => moveTo(inputs.latitude, e.target.value)} aria-invalid={!lonValid} />
                {!lonValid && <small className="field-error">Enter a number between −180 and 180.</small>}
              </label>
            </div>

            <fieldset className="landscape">
              <legend>Landscape</legend>
              <div className="field-pair">
                <label className="field">
                  <span>Continent</span>
                  <select value={inputs.continent} onChange={(e) => setLandscape("continent", e.target.value)}>
                    {options.continent.map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Climate zone</span>
                  <select value={inputs.climateZone} onChange={(e) => setLandscape("climateZone", e.target.value)}>
                    {options.climateZone.map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="field">
                <span>Vegetation</span>
                <select value={inputs.vegetationType} onChange={(e) => setLandscape("vegetationType", e.target.value)}>
                  {options.vegetationType.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              <p className="landscape-note">
                {landscapeFromNearest ? (
                  <>From {region.name}. Change any of them if you know the landscape better.</>
                ) : (
                  <>
                    Set by hand.{" "}
                    <button type="button" className="link-button" onClick={resetLandscape}>
                      Use {region.name}&apos;s landscape
                    </button>
                  </>
                )}{" "}
                Hemisphere: {latValid ? (lat >= 0 ? "northern" : "southern") : "—"}, from the latitude.
              </p>
            </fieldset>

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

function Result({ result, region, pending }: { result: ResultState | null; region: Region; pending: boolean }) {
  if (!result) {
    return (
      <Panel instrument className="result result-empty" title="Estimate">
        <div className="result-empty-body">
          <Icon name="target" size={28} />
          <p>{pending ? "Asking for an estimate…" : `Set the inputs for ${region.name} or any other place, then press Estimate burned area.`}</p>
        </div>
        <p className="disclaimer">Estimates are conditional on a fire occurring. The dataset is synthetic. This is not a forecast.</p>
      </Panel>
    );
  }

  const { estimate: e, request, context } = result;
  const isModel = e.source === "model";
  const far = context.km > EXTRAPOLATION_KM;
  const extrapolation = far || e.warnings.length > 0;
  const place = context.preset ? `in ${context.region.name}` : `at ${formatLatLon(context.lat, context.lon)}`;
  return (
    <Panel instrument className="result" title="Estimate" status={isModel ? "live" : "baseline"}>
      <div className="result-figure" aria-live="polite">
        <span className="result-label">If a fire starts {place}, its typical size is about</span>
        <strong>{formatHa(e.hectares)}</strong>
        <span className="result-range">
          {e.range.label}: {formatHa(e.range.low, false)} to {formatHa(e.range.high)}
        </span>
        {e.range.coverage !== undefined && (
          <span className="result-range-note">
            In the validation years, {Math.round(e.range.coverage * 100)} % of fires ended up within this range of their estimate.
          </span>
        )}
        {!context.preset && (
          <span className="result-near">
            {extrapolation && <StatusChip kind="extrapolation" />}
            Nearest known region: {context.region.name}, {context.region.country} · {formatInt(context.km)} km
          </span>
        )}
      </div>

      {far && (
        <p className="notice" role="status">
          <Icon name="alert" size={16} />
          This point is more than {formatInt(EXTRAPOLATION_KM)} km from every region the model learned from, so the estimate extends the model beyond its data.
        </p>
      )}

      <div className="result-scale">
        <h3>{context.preset ? "Against this region's recorded fires" : `Against recorded fires in ${context.region.name}, the nearest known region`}</h3>
        <SizeScale region={context.region} estimate={{ median: e.hectares, interval: [e.range.low, e.range.high] }} />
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

      {e.warnings.map((w) => (
        <p key={w} className="notice" role="status">
          <Icon name="alert" size={16} />
          {w}
        </p>
      ))}

      {isModel && e.modelQuality && (
        <p className="notice notice-quiet">
          <Icon name="info" size={16} />
          {e.modelQuality}
        </p>
      )}

      {!isModel && (
        <p className="notice notice-quiet">
          <Icon name="info" size={16} />
          {e.fallbackReason === "unreachable" ? "The model API did not answer, so " : "The model API is not connected, so "}
          {context.preset
            ? "this is the region's historical median instead."
            : `this is the historical median of ${context.region.name}, the nearest known region (${formatInt(context.km)} km away).`}{" "}
          It ignores the date, the exact location and the landscape; the model uses all of them.
        </p>
      )}

      <details className="request">
        <summary>{isModel ? `Request sent to the model (${e.modelVersion})` : "Request the model would receive"}</summary>
        <pre>{JSON.stringify(request, null, 2)}</pre>
      </details>

      <p className="disclaimer">{e.disclaimer}</p>
    </Panel>
  );
}
