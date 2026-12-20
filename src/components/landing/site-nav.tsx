"use client";

/**
 * The landing page's floating navigation: a frosted-glass pill fixed at the
 * top centre.
 *
 * - Desktop: hidden while the hero's own header is on screen; it glides in
 *   once that header scrolls away, so navigation is always one click away.
 * - Phones: always shown (the hero header is hidden there), with a menu
 *   button that opens a small glass panel holding every link.
 * - A fire dot slides under the section being read (scroll-spy), and a thin
 *   green-to-fire line along the pill's lower edge fills as the page scrolls.
 *
 * Scroll work writes CSS variables on the element directly, never React state
 * per frame.
 */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Mark } from "@/components/hud/hud";
import { Icon } from "@/components/hud/icon";

const SECTIONS = [
  { id: "leakage", label: "Leakage" },
  { id: "pipeline", label: "Pipeline" },
  { id: "scope", label: "Scope" },
] as const;

const PAGES = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/dashboard/audit", label: "Data audit" },
  { href: "/dashboard/estimator", label: "Estimator" },
] as const;

export function SiteNav() {
  const navRef = useRef<HTMLElement>(null);
  const linksRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const [docked, setDocked] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  // Docked once the hero's header has left the screen.
  useEffect(() => {
    const header = document.getElementById("site-header");
    if (!header) return;
    const observer = new IntersectionObserver(([entry]) => setDocked(!entry.isIntersecting));
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  // Scroll-spy: the section crossing the middle of the screen is active.
  useEffect(() => {
    const visible = new Map<string, boolean>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) visible.set(entry.target.id, entry.isIntersecting);
        setActive(SECTIONS.find((s) => visible.get(s.id))?.id ?? null);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    for (const s of SECTIONS) {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, []);

  // Move the dot under the active link (and keep it there when fonts or the window change size).
  useEffect(() => {
    const links = linksRef.current;
    if (!links) return;
    const place = () => {
      const link = active ? links.querySelector<HTMLAnchorElement>(`a[href="#${active}"]`) : null;
      if (link) links.style.setProperty("--dot-x", `${link.offsetLeft + link.offsetWidth / 2}px`);
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(links);
    return () => observer.disconnect();
  }, [active]);

  // Reading progress, 0 at the top of the page and 1 at the bottom.
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      nav.style.setProperty("--progress", String(max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  }, []);

  // Phone menu: focus its first link; close on Escape (focus back to the button) or a tap outside.
  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLAnchorElement>("a")?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      menuButtonRef.current?.focus();
    };
    const onPointer = (event: PointerEvent) => {
      if (!navRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <nav ref={navRef} className="site-nav" data-state={docked ? "docked" : "top"} aria-label="Page">
      <div className="nav-pill">
        <a href="#top" className="wordmark-link nav-mark" aria-label="PYRA, back to top">
          <Mark size={26} />
        </a>

        <div className="nav-links" ref={linksRef}>
          {SECTIONS.map((s) => (
            <a key={s.id} href={`#${s.id}`} aria-current={active === s.id ? "true" : undefined}>
              {s.label}
            </a>
          ))}
          <i className="nav-dot" data-on={active ? "" : undefined} aria-hidden="true" />
        </div>

        <Link href="/dashboard" className="nav-cta">
          Open dashboard
          <Icon name="arrow" size={14} />
        </Link>

        <button
          ref={menuButtonRef}
          type="button"
          className="nav-menu-button"
          aria-expanded={open}
          aria-controls="nav-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((o) => !o)}
        >
          <Icon name={open ? "close" : "menu"} size={18} />
        </button>

        <span className="nav-progress" aria-hidden="true" />
      </div>

      <div id="nav-menu" ref={menuRef} className="nav-menu" hidden={!open}>
        {SECTIONS.map((s) => (
          <a key={s.id} href={`#${s.id}`} aria-current={active === s.id ? "true" : undefined} onClick={close}>
            {s.label}
          </a>
        ))}
        <hr />
        {PAGES.map((p) => (
          <Link key={p.href} href={p.href} onClick={close}>
            {p.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
