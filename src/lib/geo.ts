/** Great-circle distances and the nearest of the dataset's regions. */
import { stats, type Region } from "./stats";

const EARTH_RADIUS_KM = 6371;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Haversine distance in kilometres. */
export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** The closest of the 42 regions to a point, and how far it is. */
export function nearestRegion(lat: number, lon: number): { region: Region; km: number } {
  let best = stats.regions[0];
  let bestKm = Infinity;
  for (const r of stats.regions) {
    const km = distanceKm(lat, lon, r.latitude, r.longitude);
    if (km < bestKm) {
      best = r;
      bestKm = km;
    }
  }
  return { region: best, km: bestKm };
}

/** Beyond this distance from every region, an estimate extends the model past its data. */
export const EXTRAPOLATION_KM = 500;
