import "server-only";
import { cacheLife } from "next/cache";
import { siteUrl } from "@/lib/env";

/** A driving route between two venues: [lng, lat] points, metres and seconds. */
export type DrivingRoute = { coordinates: [number, number][]; distance: number; duration: number };

/**
 * Driving route from FOSSGIS's OSRM server (the one openstreetmap.org uses
 * for directions), or ROUTER_URL. Cached for weeks per pair of points, so
 * guests opening an invitation don't each call the router.
 */
const ENDPOINT = process.env.ROUTER_URL?.replace(/\/+$/, "") || "https://routing.openstreetmap.de/routed-car";

export async function drivingRoute(from: string, to: string): Promise<DrivingRoute> {
  "use cache";
  cacheLife("weeks");
  const [fLat, fLng] = from.split(",");
  const [tLat, tLng] = to.split(",");
  const url = `${ENDPOINT}/route/v1/driving/${fLng},${fLat};${tLng},${tLat}?overview=full&geometries=geojson&alternatives=false&steps=false`;
  const request = () =>
    fetch(url, {
      headers: { "User-Agent": "Gunita invitations (route between venues)", Referer: siteUrl() },
      signal: AbortSignal.timeout(9000),
    });
  // The free router is sometimes slow: one retry.
  let response = await request().catch(() => null);
  if (!response?.ok) response = await request();
  if (!response.ok) throw new Error(`router ${response.status}`);
  const data = (await response.json()) as {
    code?: string;
    routes?: { distance: number; duration: number; geometry: { coordinates: [number, number][] } }[];
  };
  const route = data.code === "Ok" ? data.routes?.[0] : undefined;
  if (!route) throw new Error(`router: ${data.code ?? "no route"}`);
  return {
    // Rounded to ~1 m to keep the response small.
    coordinates: route.geometry.coordinates.map(([lng, lat]) => [Math.round(lng * 1e5) / 1e5, Math.round(lat * 1e5) / 1e5]),
    distance: Math.round(route.distance),
    duration: Math.round(route.duration),
  };
}
