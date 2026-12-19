"use client";

/**
 * The landing footer with the living canopy behind it.
 * The WebGL scene is code-split and client-only; it renders only while the
 * footer is on screen, and stays still for prefers-reduced-motion.
 */
import dynamic from "next/dynamic";
import { useEffect, useState, type ReactNode } from "react";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";

const CanopyField = dynamic(() => import("./canopy-field"), { ssr: false, loading: () => null });

export function CanopyFooter({ children }: { children: ReactNode }) {
  const [footer, setFooter] = useState<HTMLElement | null>(null);
  const [inView, setInView] = useState(false);
  // Mount the scene the first time the footer comes near, then keep it (pausing it off-screen).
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
      <div className="canopy-title" aria-hidden="true">
        PYRA
      </div>
      <p className="canopy-hint" aria-hidden="true">
        <span className="canopy-hint-mouse">Move through the canopy</span>
        <span className="canopy-hint-touch">Tap the canopy</span>
      </p>
      <div className="canopy-strip">{children}</div>
    </footer>
  );
}
