import "server-only";
import { api, ApiError, apiConfigured } from "@/lib/api/client";
import { demoEnabled } from "@/lib/env";
import { demoInvitation } from "@/lib/invitation/demo";
import { publicInvitationSchema, type PublicInvitation } from "@/lib/invitation/schema";
import { isValidPublicId } from "@/lib/public-id";

export type PublicLookup =
  | { kind: "found"; invitation: PublicInvitation; demo: boolean }
  | { kind: "unavailable" };

/**
 * Loads a published invitation for guests. The API returns only public fields
 * of published invitations, so a draft/archived/unknown id and a
 * non-existent one look identical.
 */
export async function getPublicInvitation(publicId: string): Promise<PublicLookup> {
  if (publicId === "demo" && demoEnabled()) {
    return { kind: "found", invitation: demoInvitation, demo: true };
  }
  if (!isValidPublicId(publicId) || !apiConfigured()) return { kind: "unavailable" };

  let data: { invitation: unknown };
  try {
    data = await api(`/v1/public/invitations/${publicId}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return { kind: "unavailable" };
    throw error;
  }
  const parsed = publicInvitationSchema.safeParse(data.invitation);
  if (!parsed.success) {
    console.error("Public invitation failed validation", { publicId, issues: parsed.error.issues.slice(0, 5) });
    return { kind: "unavailable" };
  }
  return { kind: "found", invitation: parsed.data, demo: false };
}
