"use client";

/**
 * Dashboard shell: the side rail and the page area.
 *
 * Desktop: the rail collapses to icons (button, or Ctrl/⌘ + B). The choice is
 * saved in localStorage and restored before first paint by a script in the root
 * layout (html[data-rail="collapsed"]), so there is no flash.
 * Mobile: the rail becomes a slide-in drawer opened from the top bar.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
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

const STORAGE_KEY = "pyra.rail";

/** The collapsed flag lives on <html data-rail>, so read it as an external store. */
function subscribeRail(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-rail"] });
  return () => observer.disconnect();
}
const readRail = () => document.documentElement.dataset.rail === "collapsed";
const readRailOnServer = () => false;

function useRailCollapsed() {
  const collapsed = useSyncExternalStore(subscribeRail, readRail, readRailOnServer);

  const toggle = useCallback(() => {
    const next = !readRail();
    if (next) document.documentElement.dataset.rail = "collapsed";
    else delete document.documentElement.dataset.rail;
    try {
      localStorage.setItem(STORAGE_KEY, next ? "collapsed" : "expanded");
    } catch {
      /* private mode: the choice just isn't remembered */
    }
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "b") {
        event.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);

  return { collapsed, toggle };
}

export function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { collapsed, toggle } = useRailCollapsed();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [openedAt, setOpenedAt] = useState(pathname);

  // Close the mobile drawer after navigating (adjusting state during render, per React docs).
  if (openedAt !== pathname) {
    setOpenedAt(pathname);
    setDrawerOpen(false);
  }

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setDrawerOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  return (
    <div className={drawerOpen ? "dash drawer-open" : "dash"}>
      <header className="mobile-bar">
        <Link href="/" className="wordmark-link" aria-label="PYRA home">
          <Wordmark />
        </Link>
        <button type="button" className="icon-button" onClick={() => setDrawerOpen(true)} aria-label="Open navigation" aria-expanded={drawerOpen}>
          <Icon name="menu" size={20} />
        </button>
      </header>

      <aside className="rail" aria-label="Dashboard navigation">
        <div className="rail-head">
          <Link href="/" className="wordmark-link rail-brand" aria-label="Back to the PYRA home page">
            <Wordmark withTagline />
          </Link>
          <button
            type="button"
            className="icon-button rail-toggle"
            onClick={toggle}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-pressed={collapsed}
            title={collapsed ? "Expand sidebar (Ctrl/⌘ B)" : "Collapse sidebar (Ctrl/⌘ B)"}
          >
            <Icon name="sidebar" size={18} />
          </button>
          <button type="button" className="icon-button rail-close" onClick={() => setDrawerOpen(false)} aria-label="Close navigation">
            <Icon name="close" size={18} />
          </button>
        </div>

        <nav>
          <ul>
            {NAV.map((item) => {
              const active = item.href === "/dashboard" ? pathname === item.href : pathname.startsWith(item.href);
              return (
                <li key={item.href}>
                  <Link href={item.href} className={active ? "rail-link active" : "rail-link"} aria-current={active ? "page" : undefined} data-tip={item.label}>
                    <Icon name={item.icon} size={18} />
                    <span className="rail-label">{item.label}</span>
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

      <button type="button" className="drawer-backdrop" aria-label="Close navigation" tabIndex={-1} onClick={() => setDrawerOpen(false)} />

      <main className="dash-main" id="main">
        {children}
      </main>
    </div>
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
    <div className="api-panel" aria-live="polite" title={text}>
      <StatusChip kind={chip} />
      <p>{text}</p>
    </div>
  );
}
