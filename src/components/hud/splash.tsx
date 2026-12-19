"use client";

/**
 * Splash: the PYRA mark draws itself (orbit, pine, then the flame)
 * over a thin fire line, and the layer fades out once the fonts are ready.
 *
 * - Shown on every full page load (not on in-app navigation, where the root
 *   layout stays mounted).
 * - Never shown without JavaScript (CSS only displays it on html.js), and a CSS
 *   fail-safe hides it after 3.5 s should this script not run.
 * - Exit: at least MIN_MS so the draw-in reads, at most MAX_MS so it never
 *   delays the page.
 */
import { useEffect, useState } from "react";
import { Mark } from "./hud";

const MIN_MS = 1700;
const MAX_MS = 2400;
const FADE_MS = 600;

export function Splash() {
  const [phase, setPhase] = useState<"on" | "leaving" | "gone">("on");

  useEffect(() => {
    let done = false;
    const timers: number[] = [];
    const leave = () => {
      if (done) return;
      done = true;
      setPhase("leaving");
      timers.push(window.setTimeout(() => setPhase("gone"), FADE_MS));
    };
    const started = performance.now();
    document.fonts.ready.then(() => {
      timers.push(window.setTimeout(leave, Math.max(0, MIN_MS - (performance.now() - started))));
    });
    timers.push(window.setTimeout(leave, MAX_MS));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, []);

  if (phase === "gone") return null;
  return (
    <div className="splash" data-leaving={phase === "leaving" ? "" : undefined} aria-hidden="true">
      <div className="splash-inner">
        <Mark size={76} />
        <span className="splash-line" />
      </div>
    </div>
  );
}
