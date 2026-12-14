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

/** One venue on the Location section: the main venue from Details, or an extra one (e.g. the reception). */
export type LocationVenue = {
  id: string;
  label?: string;
  name?: string;
  address?: string;
  pin?: GeoPoint;
  /** A map link without coordinates (e.g. a short share link). */
  mapUrl?: string;
};

/** The venues the Location section lists, main venue first. Venues with nothing to show are left out. */
export function locationVenues(
  inv: Pick<PublicInvitation, "venueName" | "venueAddress" | "venueLocation" | "mapUrl">,
  content: { mainLabel?: string; venues?: { id: string; label?: string; name?: string; address?: string; location?: GeoPoint; mapUrl?: string }[]; directionsUrl?: string },
): LocationVenue[] {
  const extra = (content.venues ?? [])
    .map((v) => ({
      id: v.id,
      label: v.label?.trim() || undefined,
      name: v.name?.trim() || undefined,
      address: v.address?.trim() || undefined,
      pin: v.location ?? pinFromMapUrl(v.mapUrl),
      mapUrl: v.mapUrl || undefined,
    }))
    .filter((v) => v.name || v.address || v.pin || v.mapUrl);
  const main: LocationVenue = {
    id: "main",
    label: extra.length > 0 ? content.mainLabel?.trim() || undefined : undefined,
    name: inv.venueName || undefined,
    address: inv.venueAddress || undefined,
    // The Details pin, else coordinates in the Details map link or the Location section's directions link.
    pin: venuePin(inv) ?? pinFromMapUrl(content.directionsUrl),
    // The Details link first; directionsUrl is an older Location-section field.
    mapUrl: inv.mapUrl || content.directionsUrl || undefined,
  };
  const hasMain = Boolean(main.name || main.address || main.pin || main.mapUrl);
  return hasMain ? [main, ...extra] : extra;
}
