import { attirePhotoIds, type Photo, type PublicInvitation } from "./schema";

/**
 * Photos for the cover slideshow: the cover first, then section photos in page
 * order, then the rest. Map, venue, attire and text-section pictures are left out unless
 * the host also uses them as a cover or section photo.
 */
export function slidePhotos(
  inv: Pick<PublicInvitation, "photos" | "coverPhotoId" | "sections"> & Partial<Pick<PublicInvitation, "venuePhotoId" | "receptionPhotoId">>,
): Photo[] {
  const byId = new Map(inv.photos.map((p) => [p.id, p]));
  const featured = [inv.coverPhotoId, ...inv.sections.filter((s) => s.isVisible).map((s) => s.heroPhotoId)];
  const reference = new Set<string>([inv.venuePhotoId, inv.receptionPhotoId].filter((id): id is string => !!id));
  for (const s of inv.sections) {
    if (s.type === "map" && s.content.mapPhotoId) reference.add(s.content.mapPhotoId);
    if (s.type === "text") for (const id of s.content.photoIds ?? []) reference.add(id);
    if (s.type === "attire") for (const g of s.content.groups) for (const id of attirePhotoIds(g)) reference.add(id);
  }
  const order = [...featured, ...inv.photos.map((p) => p.id)].filter((id): id is string => !!id && byId.has(id));
  const unique = [...new Set(order)];
  return unique.filter((id) => featured.includes(id) || !reference.has(id)).map((id) => byId.get(id)!);
}

