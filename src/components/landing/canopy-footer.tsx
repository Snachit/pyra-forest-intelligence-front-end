"use client";

/**
 * The landing footer, all of it laid over the living canopy:
 *   1. open columns (brand, links, status), no card;
 *   2. the PYRA name, drawn solid in front of the field;
 *   3. a thin bottom bar.
 * The WebGL scene is code-split and client-only. It listens to the whole
 * footer, renders only while the footer is on screen, and stays still for
 * prefers-reduced-motion.
 */
import dynamic from "next/dynamic";
import { useEffect, useState, type ReactNode } from "react";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";

const CanopyField = dynamic(() => import("./canopy-field"), { ssr: false, loading: () => null });

export function CanopyFooter({ children, bottom }: { children: ReactNode; bottom: ReactNode }) {
  const [footer, setFooter] = useState<HTMLElement | null>(null);
  const [inView, setInView] = useState(false);
  // Mount the scene the first time the footer comes near, then keep it (paused off-screen).
  const [seen, setSeen] = useState(false);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    if (!footer) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
        if (entry.isIntersecting) setSeen(true);
      },
      { rootMargin: "200px 0px" },
    );
    observer.observe(footer);
    return () => observer.disconnect();
  }, [footer]);

  return (
    <footer className="canopy-footer" ref={setFooter}>
      <div className="canopy-stage" aria-hidden="true">
        {seen && <CanopyField target={footer} active={inView} motion={!reduced} />}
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
