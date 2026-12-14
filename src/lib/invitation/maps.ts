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
  /** Photo of the place (an id from the invitation's photos). */
  photoId?: string;
};

type VenueFields = Pick<
  PublicInvitation,
  | "venueName"
  | "venueAddress"
  | "venueLocation"
  | "mapUrl"
  | "venueLabel"
  | "receptionLabel"
  | "receptionName"
  | "receptionAddress"
  | "receptionLocation"
  | "receptionMapUrl"
  | "venuePhotoId"
  | "receptionPhotoId"
>;

/**
 * The venues the Location section lists: the main venue (e.g. the ceremony),
 * the reception when it is somewhere else, then any older extra venues saved
 * on the section. Venues with nothing to show are left out; labels show only
 * when there is more than one venue.
 */
export function locationVenues(
  inv: Partial<VenueFields>,
  content: { mainLabel?: string; venues?: { id: string; label?: string; name?: string; address?: string; location?: GeoPoint; mapUrl?: string }[]; directionsUrl?: string },
  defaults: { main?: string; reception?: string } = {},
): LocationVenue[] {
  const t = (v?: string) => v?.trim() || undefined;
  const main: LocationVenue = {
    id: "main",
    label: t(inv.venueLabel) ?? t(content.mainLabel) ?? defaults.main,
    name: t(inv.venueName),
    address: t(inv.venueAddress),
    // The Details pin, else coordinates in the Details map link or the Location section's older directions link.
    pin: venuePin({ venueLocation: inv.venueLocation, mapUrl: inv.mapUrl }) ?? pinFromMapUrl(content.directionsUrl),
    mapUrl: inv.mapUrl || content.directionsUrl || undefined,
    photoId: inv.venuePhotoId,
  };
  const reception: LocationVenue = {
    id: "reception",
    label: t(inv.receptionLabel) ?? defaults.reception,
    name: t(inv.receptionName),
    address: t(inv.receptionAddress),
    pin: inv.receptionLocation ?? pinFromMapUrl(inv.receptionMapUrl),
    mapUrl: inv.receptionMapUrl || undefined,
    photoId: inv.receptionPhotoId,
  };
  const extra: LocationVenue[] = (content.venues ?? []).map((v) => ({
    id: v.id,
    label: t(v.label),
    name: t(v.name),
    address: t(v.address),
    pin: v.location ?? pinFromMapUrl(v.mapUrl),
    mapUrl: v.mapUrl || undefined,
  }));
  const shown = [main, reception, ...extra].filter((v) => v.name || v.address || v.pin || v.mapUrl || v.photoId);
  return shown.length > 1 ? shown : shown.map((v) => ({ ...v, label: undefined }));
}

/** Google Maps driving directions from one venue to another. */
export function directionsBetween(from: GeoPoint, to: GeoPoint): string {
  return `https://www.google.com/maps/dir/?api=1&origin=${fixed(from.lat)},${fixed(from.lng)}&destination=${fixed(to.lat)},${fixed(to.lng)}&travelmode=driving`;
}

/**
 * Moves a reception saved on the Location section by an earlier version (its
 * `venues` list and `mainLabel`) into the reception fields in Details, where
 * the host can now see and edit it. Returns the content unchanged when there
 * is nothing to move.
 */
export function moveLegacyVenues<T extends {
  venueLabel?: string;
  receptionLabel?: string;
  receptionName?: string;
  receptionAddress?: string;
  receptionLocation?: GeoPoint;
  receptionMapUrl?: string;
  sections: { type: string; content: unknown }[];
}>(content: T): T {
  const index = content.sections.findIndex((s) => s.type === "map");
  if (index < 0) return content;
  const section = content.sections[index] as { type: "map"; content: { mainLabel?: string; venues?: { label?: string; name?: string; address?: string; location?: GeoPoint; mapUrl?: string }[] } };
  const venues = section.content.venues ?? [];
  if (venues.length === 0 && !section.content.mainLabel) return content;
  const hasReception = Boolean(content.receptionName || content.receptionAddress || content.receptionMapUrl || content.receptionLocation);
  const [first, ...rest] = venues;
  const next = { ...content };
  if (first && !hasReception) {
    next.receptionLabel = first.label;
    next.receptionName = first.name;
    next.receptionAddress = first.address;
    next.receptionLocation = first.location;
    next.receptionMapUrl = first.mapUrl;
  }
  if (section.content.mainLabel && !next.venueLabel) next.venueLabel = section.content.mainLabel;
  const keep = first && !hasReception ? rest : venues;
  const sectionContent = { ...section.content };
  delete sectionContent.mainLabel;
  delete sectionContent.venues;
  next.sections = content.sections.map((s, i) =>
    i === index ? { ...s, content: keep.length > 0 ? { ...sectionContent, venues: keep } : sectionContent } : s,
  );
  return next;
}
