import type { InvitationContent, PublicInvitation } from "./schema";

/**
 * Turns an in-progress draft into the shape the guest page renders, filling
 * gaps with placeholders so the live preview always works. Mirrors what the
 * API does for guests (e.g. hides the address when showAddress is off).
 */
export function toPreview(content: InvitationContent, publicId: string, today: string): PublicInvitation {
  const { showAddress, ...rest } = content;
  return {
    ...rest,
    publicId,
    hostNames: content.hostNames.trim() || "Your names here",
    eventDate: content.eventDate ?? today,
    startTime: content.startTime ?? "15:00",
    venueAddress: showAddress ? content.venueAddress : undefined,
    venueLocation: showAddress ? content.venueLocation : undefined,
    mapUrl: showAddress ? content.mapUrl : undefined,
  };
}
