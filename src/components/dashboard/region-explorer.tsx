"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { SizeScale } from "@/components/charts/charts";
import { Globe } from "@/components/globe/globe";
import { Icon } from "@/components/hud/icon";
import { Panel } from "@/components/hud/hud";
import { formatHa, formatInt, formatLatLon, formatMonths } from "@/lib/format";
import { heatColor, heatT } from "@/lib/heat";
import { MONTHS_SHORT, maxRegionMedian, minRegionMedian, regionsById, stats } from "@/lib/stats";

type SortKey = "median" | "events" | "name";

export function RegionExplorer() {
  const [selectedId, setSelectedId] = useState<string>("us_ca");
  const [sort, setSort] = useState<SortKey>("median");
  const selected = regionsById.get(selectedId)!;

  const rows = useMemo(() => {
    const list = [...stats.regions];
    if (sort === "median") list.sort((a, b) => b.burnArea.median - a.burnArea.median);
    if (sort === "events") list.sort((a, b) => b.events - a.events);
    if (sort === "name") list.sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }, [sort]);

  return (
    <div className="explorer">
      <Panel instrument className="explorer-globe" title="Where the fires are" note="Dot size is the number of fires. Colour is the median burned area." status="real">
        <Globe className="panel-globe" regions={stats.regions} selectedId={selectedId} onSelect={setSelectedId} distance={4.2} />
        <div className="heat-legend" aria-hidden="true">
          <span>{formatHa(minRegionMedian)}</span>
          <i />
          <span>{formatHa(maxRegionMedian)}</span>
        </div>
      </Panel>

      <Panel className="explorer-detail" title={selected.name} note={`${selected.country}, ${selected.continent}`}>
        <dl className="detail-list">
          <div>
            <dt>Median fire</dt>
            <dd className="detail-big" style={{ color: heatColor(heatT(selected.burnArea.median, minRegionMedian, maxRegionMedian)) }}>
              {formatHa(selected.burnArea.median)}
            </dd>
          </div>
          <div>
            <dt>Half of fires burned</dt>
            <dd>
              {formatHa(selected.burnArea.p25, false)} to {formatHa(selected.burnArea.p75)}
            </dd>
          </div>
          <div>
            <dt>Fires recorded</dt>
            <dd>{formatInt(selected.events)}</dd>
          </div>
          <div>
            <dt>Fire season</dt>
            <dd>{formatMonths(selected.fireSeasonMonths, MONTHS_SHORT)}</dd>
          </div>
          <div>
            <dt>Climate zone</dt>
            <dd>{selected.climateZone}</dd>
          </div>
          <div>
            <dt>Vegetation</dt>
            <dd>{selected.vegetationType}</dd>
          </div>
          <div>
            <dt>Centre</dt>
            <dd>{formatLatLon(selected.latitude, selected.longitude)}</dd>
          </div>
        </dl>
        <SizeScale region={selected} />
        <Link href={`/dashboard/estimator?region=${selected.id}`} className="button button-primary button-block">
          Estimate a fire in {selected.name}
          <Icon name="arrow" size={16} />
        </Link>
      </Panel>

      <Panel
        className="explorer-list"
        title="All 42 regions"
        actions={
          <label className="select-inline">
            <span className="sr-only">Sort regions by</span>
            <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
              <option value="median">Largest median fire</option>
              <option value="events">Most fires</option>
              <option value="name">Name</option>
            </select>
          </label>
        }
      >
        <ol className="region-list">
          {rows.map((r) => (
            <li key={r.id}>
              <button type="button" className={r.id === selectedId ? "region-row active" : "region-row"} onClick={() => setSelectedId(r.id)} aria-pressed={r.id === selectedId}>
                <i style={{ background: heatColor(heatT(r.burnArea.median, minRegionMedian, maxRegionMedian)) }} aria-hidden="true" />
                <span className="region-name">
                  {r.name}
                  <small>{r.country}</small>
                </span>
                <span className="region-num">{sort === "events" ? formatInt(r.events) : formatHa(r.burnArea.median)}</span>
              </button>
            </li>
          ))}
        </ol>
      </Panel>
    </div>
  );
}
