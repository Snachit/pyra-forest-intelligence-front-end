"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/hud/icon";
import { StatusChip, Wordmark } from "@/components/hud/hud";
import { useApiStatus } from "@/lib/api/use-api-status";
import { API_URL } from "@/lib/api/client";
import { stats } from "@/lib/stats";

export const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/dashboard", label: "Overview", icon: "globe" },
  { href: "/dashboard/seasons", label: "Seasons & history", icon: "season" },
  { href: "/dashboard/audit", label: "Data audit", icon: "audit" },
  { href: "/dashboard/estimator", label: "Estimator", icon: "target" },
  { href: "/dashboard/model", label: "Model", icon: "model" },
];

export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="rail">
      <Link href="/" className="wordmark-link rail-brand" aria-label="Back to the PYRA home page">
        <Wordmark />
      </Link>
      <nav aria-label="Dashboard">
        <ul>
          {NAV.map((item) => {
            const active = item.href === "/dashboard" ? pathname === item.href : pathname.startsWith(item.href);
            return (
              <li key={item.href}>
                <Link href={item.href} className={active ? "rail-link active" : "rail-link"} aria-current={active ? "page" : undefined}>
                  <Icon name={item.icon} size={18} />
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="rail-foot">
        <ApiPanel />
        <p className="rail-dataset">
          Dataset <code title={stats.source.sha256}>{stats.source.sha256.slice(0, 8)}</code>
          <br />
          {stats.totals.events.toLocaleString("en-GB")} fires, read-only
        </p>
      </div>
    </aside>
  );
}

function ApiPanel() {
  const status = useApiStatus();
  const text = {
    "not-configured": "No API configured. Estimates use the regional baseline.",
    checking: "Checking the API…",
    online: "Connected to the trained model.",
    offline: `Cannot reach ${API_URL}. Estimates use the regional baseline.`,
  }[status];
  const chip = status === "online" ? "live" : status === "offline" ? "offline" : "pending";
  return (
    <div className="api-panel" aria-live="polite">
      <StatusChip kind={chip} />
      <p>{text}</p>
    </div>
  );
}
