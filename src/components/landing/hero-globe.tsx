"use client";

import { useRouter } from "next/navigation";
import { Globe } from "@/components/globe/globe";
import { stats } from "@/lib/stats";

/** The hero globe: clicking a region opens the estimator for that region. */
export function HeroGlobe() {
  const router = useRouter();
  return (
    <Globe
      className="hero-globe"
      regions={stats.regions}
      distance={4.1}
      initialView={[24, -20]}
      onSelect={(id) => router.push(`/dashboard/estimator?region=${id}`)}
    />
  );
}
