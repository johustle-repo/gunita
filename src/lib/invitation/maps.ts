import type { GeoPoint, PublicInvitation } from "./schema";
import { pinFromMapUrl } from "./map-url";

/**
 * The venue pin for guests: the host's pin, or the coordinates inside their
 * map link. (For a private venue the API removes the address, pin and map
 * link, so nothing is derived then.)
 */
export function venuePin(inv: Pick<PublicInvitation, "venueLocation" | "mapUrl">): GeoPoint | undefined {
  return inv.venueLocation ?? pinFromMapUrl(inv.mapUrl);
}

const fixed = (n: number) => n.toFixed(6);

/** Direction and map links built from a venue pin. */
export function directionLinks(point: GeoPoint) {
  const lat = fixed(point.lat);
  const lng = fixed(point.lng);
  return {
    google: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`,
    waze: `https://waze.com/ul?ll=${lat},${lng}&navigate=yes`,
    osm: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=${point.zoom ?? 16}/${lat}/${lng}`,
  };
}
