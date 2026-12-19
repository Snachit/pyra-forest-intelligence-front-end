import { useCallback, useState } from "react";

export function usePyraEntry() {
  const [isDashboardOpen, setIsDashboardOpen] = useState(false);
  const openDashboard = useCallback(() => setIsDashboardOpen(true), []);
  const closeDashboard = useCallback(() => setIsDashboardOpen(false), []);

  return { isDashboardOpen, openDashboard, closeDashboard };
}
