"use client";

/**
 * Plays a section's entrance once: sets data-revealed the first time the
 * element is well into the viewport, then stops observing. The animation
 * itself lives in CSS ([data-revealed] selectors in globals.css).
 *
 * Until this script runs, html lacks the "js" class, so CSS shows the final
 * state (no hidden content if JavaScript fails). Reduced motion: CSS shows the
 * final state without transitions.
 */
import { useEffect, useRef, type ElementType, type ReactNode } from "react";

export function Reveal({ as: Tag = "section", className, children, ...rest }: { as?: ElementType; className?: string; children: ReactNode } & Record<string, unknown>) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        el.dataset.revealed = "";
        observer.disconnect();
      },
      { threshold: 0.25 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <Tag ref={ref} className={className} data-reveal="" {...rest}>
      {children}
    </Tag>
  );
}
