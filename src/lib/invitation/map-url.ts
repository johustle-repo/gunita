import type { GeoPoint } from "./schema";

const valid = (lat: number, lng: number) =>
  Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);

/**
 * Reads a map pin out of a pasted Google Maps, Waze or OpenStreetMap link, if
 * the link carries coordinates. Short share links (maps.app.goo.gl) do not.
 */
export function pinFromMapUrl(url: string | undefined): GeoPoint | undefined {
  if (!url) return undefined;
  let decoded = url;
  try {
    decoded = decodeURIComponent(url);
  } catch {
    /* keep raw */
  }
  const num = String.raw`(-?\d{1,3}(?:\.\d+)?)`;
  const patterns: RegExp[] = [
    // Google place pages: the exact place, more precise than the view centre.
    new RegExp(String.raw`!3d${num}!4d${num}`),
    // OpenStreetMap marker
    new RegExp(String.raw`[?&]mlat=${num}&mlon=${num}`),
    // Query parameters used by Google, Waze and others
    new RegExp(String.raw`[?&](?:q|query|destination|daddr|ll|center|near)=${num},\s?${num}`),
    // Google map view: /@lat,lng,zoom
    new RegExp(String.raw`@${num},${num}`),
    // OpenStreetMap view: #map=zoom/lat/lng
    new RegExp(String.raw`#map=\d{1,2}/${num}/${num}`),
  ];
  for (const pattern of patterns) {
    const match = decoded.match(pattern);
    if (match) {
      const lat = Number(match[1]);
      const lng = Number(match[2]);
      if (valid(lat, lng)) return { lat, lng, zoom: 16 };
    }
  }
  return undefined;
}
