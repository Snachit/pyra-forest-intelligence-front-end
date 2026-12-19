import { useState } from "react";
import type { View } from "../visuals";

export function useDashboardState() {
  const [view, setView] = useState<View>("overview");
  const [region, setRegion] = useState("All regions");

  return { view, setView, region, setRegion };
}
