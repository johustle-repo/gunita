import type { GeoPoint } from "@/lib/invitation/schema";

type LatLng = Pick<GeoPoint, "lat" | "lng">;

export type RouteData = { coordinates: [number, number][]; distance: number; duration: number };

/** One request per pair of points per page, shared by the map and the venue connector. */
const requests = new Map<string, Promise<RouteData | null>>();

export function fetchRoute(from: LatLng, to: LatLng): Promise<RouteData | null> {
  const key = `${from.lat},${from.lng};${to.lat},${to.lng}`;
  let request = requests.get(key);
  if (!request) {
    request = fetch(`/api/route?from=${from.lat},${from.lng}&to=${to.lat},${to.lng}`)
      .then((r) => (r.ok ? (r.json() as Promise<RouteData>) : null))
      .catch(() => null);
    // A failed request may be retried later (e.g. on the next visit to the screen).
    void request.then((data) => {
      if (!data) requests.delete(key);
    });
    requests.set(key, request);
  }
  return request;
}

/** Straight-line distance in metres (used when no driving route is available). */
export function straightDistance(a: LatLng, b: LatLng): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}
