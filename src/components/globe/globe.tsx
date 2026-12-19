"use client";

/**
 * Lazy, client-only wrapper for the WebGL globe.
 * WebGL cannot render on the server, so the scene is loaded with ssr: false
 * and a quiet placeholder keeps the layout stable while it loads.
 */
import dynamic from "next/dynamic";
import type { GlobeProps } from "./globe-scene";

const GlobeScene = dynamic(() => import("./globe-scene"), {
  ssr: false,
  loading: () => <div className="globe-placeholder" aria-hidden="true" />,
});

export function Globe(props: GlobeProps) {
  return <GlobeScene {...props} />;
}
