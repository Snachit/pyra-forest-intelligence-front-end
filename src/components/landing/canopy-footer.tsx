"use client";

/**
 * The landing footer, all of it laid over a topographic fire map:
 *   1. open columns (brand, links, status), no card;
 *   2. the PYRA name, drawn solid in front of the field;
 *   3. a thin bottom bar.
 * The WebGL map is code-split and client-only. It listens to the whole
 * footer, renders only while the footer is on screen, and stays still for
 * prefers-reduced-motion.
 *
 * Sticky reveal: when the footer fits in the window, it is pinned to the
 * bottom behind the page, and the page slides up to uncover it. A footer
 * taller than the window (small phones) scrolls normally, so none of it is
 * ever out of reach.
 */
import dynamic from "next/dynamic";
import { useEffect, useState, type ReactNode } from "react";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";

const TopoField = dynamic(() => import("./topo-field"), { ssr: false, loading: () => null });

export function CanopyFooter({ children, bottom }: { children: ReactNode; bottom: ReactNode }) {
  const [footer, setFooter] = useState<HTMLElement | null>(null);
  const [inView, setInView] = useState(false);
  const [fits, setFits] = useState(false);
  // Mount the scene the first time the footer comes near, then keep it (paused off-screen).
  const [seen, setSeen] = useState(false);
  const reduced = usePrefersReducedMotion();

  // Pinned, the footer always sits at the bottom of the window behind the
  // page, so it is "on screen" only once the end of the page above has
  // scrolled past the bottom edge (with 200 px of lead).
  useEffect(() => {
    if (!footer) return;
    const above = footer.previousElementSibling;
    let frame = 0;
    const check = () => {
      frame = 0;
      const edge = above ? above.getBoundingClientRect().bottom : footer.getBoundingClientRect().top;
      const visible = edge < window.innerHeight + 200;
      setInView(visible);
      if (visible) setSeen(true);
      setFits(footer.offsetHeight <= window.innerHeight);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(footer);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  }, [footer]);

  return (
    <footer className={fits ? "canopy-footer is-pinned" : "canopy-footer"} ref={setFooter}>
      <div className="canopy-stage" aria-hidden="true">
        {seen && <TopoField target={footer} active={inView} motion={!reduced} />}
      </div>
      <div className="footer-main">{children}</div>
      <div className="canopy-band">
        <p className="canopy-title" aria-hidden="true">
          PYRA
        </p>
      </div>
      <div className="footer-bottom">{bottom}</div>
    </footer>
  );
}
