"use client";

import { Dashboard } from "@/components/pyra/dashboard";
import { Landing, SignalBand, SignalSection, SiteFooter, WorkflowBento } from "@/components/pyra/landing";
import { usePyraEntry } from "@/components/pyra/hooks/use-pyra-entry";

export default function Home() {
  const { isDashboardOpen, openDashboard, closeDashboard } = usePyraEntry();

  if (isDashboardOpen) return <Dashboard onExit={closeDashboard} />;

  return <>
    <main id="top">
      <Landing onEnter={openDashboard} />
      <SignalSection />
      <WorkflowBento />
      <SignalBand />
    </main>
    <div className="footer-reveal" id="site-footer">
      <SiteFooter />
    </div>
  </>;
}
