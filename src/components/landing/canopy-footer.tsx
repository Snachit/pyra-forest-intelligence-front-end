"use client";

/**
 * The landing footer:
 *   1. open columns (brand, links, status), no card;
 *   2. the living canopy band, with the PYRA name drawn solid in front of it;
 *   3. a thin bottom bar.
 * The WebGL scene is code-split and client-only. It listens to the band only,
 * renders only while the band is on screen, and stays still for prefers-reduced-motion.
 */
import dynamic from "next/dynamic";
import { useEffect, useState, type ReactNode } from "react";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";

const CanopyField = dynamic(() => import("./canopy-field"), { ssr: false, loading: () => null });

export function CanopyFooter({ children, bottom }: { children: ReactNode; bottom: ReactNode }) {
  const [band, setBand] = useState<HTMLElement | null>(null);
  const [inView, setInView] = useState(false);
  // Mount the scene the first time the band comes near, then keep it (paused off-screen).
  const [seen, setSeen] = useState(false);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    if (!band) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
        if (entry.isIntersecting) setSeen(true);
      },
      { rootMargin: "200px 0px" },
    );
    observer.observe(band);
    return () => observer.disconnect();
  }, [band]);

  return (
    <footer className="canopy-footer">
      <div className="footer-main">{children}</div>
      <div className="canopy-band" ref={setBand}>
        <div className="canopy-stage" aria-hidden="true">
          {seen && <CanopyField target={band} active={inView} motion={!reduced} />}
        </div>
        <p className="canopy-title" aria-hidden="true">
          PYRA
        </p>
      </div>
      <div className="footer-bottom">{bottom}</div>
    </footer>
  );
}
