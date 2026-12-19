#!/usr/bin/env node
/**
 * PYRA dashboard: precompute the dotted landmass for the 3D globe.
 *
 * Samples an evenly spaced (Fibonacci) grid of points on the sphere and keeps
 * the ones that fall on land, using Natural Earth 1:110m land polygons
 * shipped with the `world-atlas` package. The output is a flat array
 * [lat0, lon0, lat1, lon1, ...] in src/data/land-points.json, so the browser
 * never has to download map data or do geometry at runtime (works offline).
 *
 * Run:  npm run data:globe
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { feature } from "topojson-client";

const require = createRequire(import.meta.url);
const HERE = dirname(fileURLToPath(import.meta.url));
const OUT_PATH = resolve(HERE, "../src/data/land-points.json");
const SAMPLES = 36000; // points on the whole sphere; roughly a quarter land on solid ground

const topology = JSON.parse(readFileSync(require.resolve("world-atlas/land-110m.json"), "utf8"));
const land = feature(topology, topology.objects.land);

// Collect polygons as arrays of rings ([lon, lat] pairs) with bounding boxes.
const polygons = [];
for (const f of land.features) {
  const geom = f.geometry;
  const list = geom.type === "Polygon" ? [geom.coordinates] : geom.coordinates;
  for (const rings of list) {
    let minLon = 180, maxLon = -180, minLat = 90, maxLat = -90;
    for (const [lon, lat] of rings[0]) {
      minLon = Math.min(minLon, lon); maxLon = Math.max(maxLon, lon);
      minLat = Math.min(minLat, lat); maxLat = Math.max(maxLat, lat);
    }
    polygons.push({ rings, minLon, maxLon, minLat, maxLat });
  }
}

/** Even-odd ray casting on one ring. */
function inRing(lon, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function onLand(lon, lat) {
  for (const p of polygons) {
    if (lon < p.minLon || lon > p.maxLon || lat < p.minLat || lat > p.maxLat) continue;
    if (inRing(lon, lat, p.rings[0]) && !p.rings.slice(1).some((hole) => inRing(lon, lat, hole))) return true;
  }
  return false;
}

const golden = Math.PI * (3 - Math.sqrt(5));
const points = [];
for (let i = 0; i < SAMPLES; i++) {
  const y = 1 - (i / (SAMPLES - 1)) * 2;
  const lat = (Math.asin(y) * 180) / Math.PI;
  let lon = ((((i * golden) * 180) / Math.PI) % 360) - 180;
  if (lon < -180) lon += 360;
  if (lat < -60) continue; // skip Antarctica: no data there, and it clutters the south pole
  if (onLand(lon, lat)) points.push(Math.round(lat * 10) / 10, Math.round(lon * 10) / 10);
}

writeFileSync(OUT_PATH, JSON.stringify(points) + "\n");
console.log(`Land points: ${points.length / 2} of ${SAMPLES} samples → ${OUT_PATH}`);
