import type { Metadata } from "next";
import { Suspense } from "react";
import { Estimator } from "@/components/dashboard/estimator";
import { PageHeader } from "@/components/hud/hud";
import { regionsById } from "@/lib/stats";

export const metadata: Metadata = { title: "Estimator" };

const DEFAULT_REGION = "us_ca";

/** Reads ?region= (set when a region is picked on the landing globe or the overview). */
async function EstimatorFromQuery({ searchParams }: { searchParams: PageProps<"/dashboard/estimator">["searchParams"] }) {
  const { region } = await searchParams;
  const requested = typeof region === "string" && regionsById.has(region) ? region : DEFAULT_REGION;
  return <Estimator key={requested} initialRegionId={requested} />;
}

export default function EstimatorPage({ searchParams }: PageProps<"/dashboard/estimator">) {
  return (
    <>
      <PageHeader
        title="Estimator"
        lede="Pick a place and a date. PYRA estimates how large a fire there could grow, using only what is known before ignition."
      />
      {/* The static shell prerenders; the query-dependent part streams in. */}
      <Suspense fallback={<Estimator initialRegionId={DEFAULT_REGION} />}>
        <EstimatorFromQuery searchParams={searchParams} />
      </Suspense>
    </>
  );
}
