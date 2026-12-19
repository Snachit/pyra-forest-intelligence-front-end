import type { Metadata } from "next";
import { RegionExplorer } from "@/components/dashboard/region-explorer";
import { PageHeader, Stat, StatusChip } from "@/components/hud/hud";
import { formatHa, formatInt, formatPct } from "@/lib/format";
import { stats } from "@/lib/stats";

export const metadata: Metadata = { title: "Overview" };

export default function OverviewPage() {
  const { totals, target } = stats;
  return (
    <>
      <PageHeader
        title="Overview"
        lede="Every fire in the dataset, by region. These are descriptive numbers computed from the file, not model output."
      >
        <StatusChip kind="real" />
      </PageHeader>

      <dl className="kpis">
        <Stat label="Fires recorded" value={formatInt(totals.events)} detail={`${totals.firstDate} to ${totals.lastDate}`} />
        <Stat label="Regions" value={totals.regions} detail={`${totals.countries} countries, ${totals.continents} continents`} />
        <Stat label="Median fire" value={formatHa(target.median)} detail={`Mean ${formatHa(target.mean)}, pulled up by the tail`} />
        <Stat label="Largest fire" value={formatHa(target.max)} detail={`${target.over1MHa} fires above 1 M ha`} />
        <Stat label="Share held by the top 1 %" value={formatPct(target.top1Share)} detail={`${target.top1Count} fires out of ${formatInt(totals.events)}`} />
      </dl>

      <RegionExplorer />
    </>
  );
}
