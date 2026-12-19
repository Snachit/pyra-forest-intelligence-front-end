import type { Metadata } from "next";
import { LogHistogram, MonthChart, RawHistogram, SeasonGrid, YearChart } from "@/components/charts/charts";
import { PageHeader, Panel, StatusChip } from "@/components/hud/hud";
import { formatInt, formatPct } from "@/lib/format";
import { stats } from "@/lib/stats";

export const metadata: Metadata = { title: "Seasons & history" };

export default function SeasonsPage() {
  const { splits, target, futureDatedEvents, futureCutoff } = stats;
  const train = splits.find((s) => s.name === "train")!;
  const test = splits.find((s) => s.name === "test")!;
  return (
    <>
      <PageHeader
        title="Seasons & history"
        lede="When fires happen, how big they get, and how the years are split so the model is always tested on a future it has not seen."
      >
        <StatusChip kind="real" />
      </PageHeader>

      <div className="grid-2-1">
        <Panel
          title="Fires per year"
          note={`Anomaly seasons grow from ${formatPct(train.anomalyShare)} of training fires to ${formatPct(test.anomalyShare)} of test fires, so the test years are harder than the past.`}
        >
          <YearChart />
          <p className="panel-foot">
            {futureDatedEvents} fires dated after {futureCutoff} are left out of every split. The anomaly flag is used to break down results, never as an input.
          </p>
        </Panel>

        <Panel title="Fires per month" note="Summed over all regions. On its own, the month says little: each region burns in its own 3 to 6 months.">
          <MonthChart />
        </Panel>
      </div>

      <Panel
        className="season-panel"
        title="Fire seasons, region by region"
        note="Regions are ordered from north to south. The line marks the equator: below it, the season moves to the southern summer."
      >
        <SeasonGrid />
      </Panel>

      <div className="grid-1-1">
        <Panel title="Burned area as recorded" note={`Skew ${target.skewRaw.toFixed(1)}. Almost every fire sits in the first bar; a few reach tens of millions of hectares.`}>
          <RawHistogram />
        </Panel>
        <Panel title="Burned area after log(1 + x)" note={`Skew ${target.skewLog.toFixed(2)}. This is the scale PYRA learns on. Back-transforming gives a median, not a mean.`}>
          <LogHistogram />
        </Panel>
      </div>

      <p className="page-foot">
        Split sizes: {splits.map((s) => `${s.label.toLowerCase()} ${formatInt(s.events)}`).join(", ")}. Whole years stay on one side, so no region-year is ever split.
      </p>
    </>
  );
}
