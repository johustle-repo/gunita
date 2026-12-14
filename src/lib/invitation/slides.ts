import { attirePhotoIds, type Photo, type PublicInvitation } from "./schema";

/**
 * Photos for the cover slideshow: the cover first, then section photos in page
 * order, then the rest. Map images and attire references are left out unless
 * the host also uses them as a cover or section photo.
 */
export function slidePhotos(inv: Pick<PublicInvitation, "photos" | "coverPhotoId" | "sections">): Photo[] {
  const byId = new Map(inv.photos.map((p) => [p.id, p]));
  const featured = [inv.coverPhotoId, ...inv.sections.filter((s) => s.isVisible).map((s) => s.heroPhotoId)];
  const reference = new Set<string>();
  for (const s of inv.sections) {
    if (s.type === "map" && s.content.mapPhotoId) reference.add(s.content.mapPhotoId);
    if (s.type === "attire") for (const g of s.content.groups) for (const id of attirePhotoIds(g)) reference.add(id);
  }
  const order = [...featured, ...inv.photos.map((p) => p.id)].filter((id): id is string => !!id && byId.has(id));
  const unique = [...new Set(order)];
  return unique.filter((id) => featured.includes(id) || !reference.has(id)).map((id) => byId.get(id)!);
}

