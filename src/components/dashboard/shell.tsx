"use client";

/**
 * Dashboard shell: the side rail and the page area.
 *
 * Desktop: the rail collapses to an icon column (edge handle, or Ctrl/⌘ + B).
 * Icons keep the same position in both states; only the width animates and
 * labels fade. The choice is saved in localStorage and restored before first
 * paint by a script in the root layout (html[data-rail="collapsed"]).
 * Keys 1–5 jump between sections when no field has focus.
 * Mobile: the rail becomes a slide-in drawer opened from the top bar.
 */
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/hud/icon";
import { StatusChip, Wordmark } from "@/components/hud/hud";
import { useApiStatus } from "@/lib/api/use-api-status";
import { API_URL } from "@/lib/api/client";
import { stats } from "@/lib/stats";

type NavItem = { href: string; label: string; icon: IconName };

export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Explore",
    items: [
      { href: "/dashboard", label: "Overview", icon: "globe" },
      { href: "/dashboard/seasons", label: "Seasons & history", icon: "season" },
    ],
  },
  { label: "Trust", items: [{ href: "/dashboard/audit", label: "Data audit", icon: "audit" }] },
  {
    label: "Model",
    items: [
      { href: "/dashboard/estimator", label: "Estimator", icon: "target" },
      { href: "/dashboard/model", label: "Model", icon: "model" },
    ],
  },
];
const NAV = NAV_GROUPS.flatMap((group) => group.items);

const STORAGE_KEY = "pyra.rail";

/** The collapsed flag lives on <html data-rail>, so read it as an external store. */
function subscribeRail(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-rail"] });
  return () => observer.disconnect();
}
const readRail = () => document.documentElement.dataset.rail === "collapsed";
const readRailOnServer = () => false;

function isTyping(target: EventTarget | null) {
  return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
}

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

  return { collapsed, toggle };
}

/** ⌘/Ctrl + B toggles the rail; 1–5 open a section. */
function useShortcuts(toggle: () => void) {
  const router = useRouter();
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === "b") {
        event.preventDefault();
        toggle();
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) return;
      const index = Number(event.key) - 1;
      if (Number.isInteger(index) && index >= 0 && index < NAV.length) router.push(NAV[index].href);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle, router]);
}

export function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { collapsed, toggle } = useRailCollapsed();
  useShortcuts(toggle);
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

  const toggleLabel = collapsed ? "Expand sidebar" : "Collapse sidebar";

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
          <button type="button" className="icon-button rail-close" onClick={() => setDrawerOpen(false)} aria-label="Close navigation">
            <Icon name="close" size={18} />
          </button>
        </div>

        <button type="button" className="rail-handle" onClick={toggle} aria-label={toggleLabel} aria-expanded={!collapsed}>
          <Icon name="chevron" size={14} />
          <span className="rail-tip" aria-hidden="true">
            {toggleLabel}
            <kbd>⌘B</kbd>
          </span>
        </button>

        <nav className="rail-nav">
          {NAV_GROUPS.map((group) => (
            <div className="rail-group" key={group.label}>
              <p className="rail-group-label">{group.label}</p>
              <ul>
                {group.items.map((item) => {
                  const active = item.href === "/dashboard" ? pathname === item.href : pathname.startsWith(item.href);
                  const shortcut = NAV.indexOf(item) + 1;
                  return (
                    <li key={item.href}>
                      <Link href={item.href} className={active ? "rail-link active" : "rail-link"} aria-current={active ? "page" : undefined} aria-keyshortcuts={String(shortcut)}>
                        <Icon name={item.icon} size={18} />
                        <span className="rail-label">{item.label}</span>
                        <kbd className="rail-key" aria-hidden="true">
                          {shortcut}
                        </kbd>
                        <span className="rail-tip" aria-hidden="true">
                          {item.label}
                          <kbd>{shortcut}</kbd>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="rail-foot">
          <ApiStatus />
          <Link href="/" className="rail-link rail-home">
            <Icon name="home" size={18} />
            <span className="rail-label">Back to home</span>
            <span className="rail-tip" aria-hidden="true">
              Back to home
            </span>
          </Link>
        </div>
      </aside>

      <button type="button" className="drawer-backdrop" aria-label="Close navigation" tabIndex={-1} onClick={() => setDrawerOpen(false)} />

      <main className="dash-main" id="main">
        {children}
      </main>
    </div>
  );
}

/** Expanded: a compact status card. Collapsed: one icon with a status dot, details in its tooltip. */
function ApiStatus() {
  const status = useApiStatus();
  const text = {
    "not-configured": "No API configured. Estimates use the regional baseline.",
    checking: "Checking the API…",
    online: "Connected to the trained model.",
    offline: `Cannot reach ${API_URL}. Estimates use the regional baseline.`,
  }[status];
  const chip = status === "online" ? "live" : status === "offline" ? "offline" : "pending";
  return (
    <div className={`rail-status rail-status-${chip}`} aria-live="polite">
      <div className="rail-status-card">
        <StatusChip kind={chip} />
        <p>{text}</p>
        <p className="rail-dataset">
          Dataset <code title={stats.source.sha256}>{stats.source.sha256.slice(0, 8)}</code> · {stats.totals.events.toLocaleString("en-GB")} fires
        </p>
      </div>
      <div className="rail-status-icon" tabIndex={0} role="img" aria-label={text}>
        <Icon name="pulse" size={18} />
        <i className="rail-status-dot" />
        <span className="rail-tip rail-tip-wide" aria-hidden="true">
          {text}
        </span>
      </div>
    </div>
  );
}
