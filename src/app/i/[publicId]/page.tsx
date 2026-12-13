import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { InvitationView } from "@/components/invitation/InvitationView";
import { getPublicInvitation } from "@/lib/data/public-invitation";
import { invitationUrl, siteUrl } from "@/lib/env";
import { formatLongDate } from "@/lib/invitation/time";
import { celebrationLabel } from "@/lib/invitation/event-types";

// Whether an invitation is published decides the whole page, so it renders
// per request and an unavailable link returns a real 404.
export const instant = false;

// Always per request: published status can change at any time, and date
// formatting (Luxon) reads the current time internally.
const load = cache(async (publicId: string) => {
  await connection();
  return getPublicInvitation(publicId);
});

export async function generateMetadata({ params }: PageProps<"/i/[publicId]">): Promise<Metadata> {
  const { publicId } = await params;
  const result = await load(publicId);
  // Resolving "unavailable" here, before any HTML streams, lets the
  // response carry a real 404 status.
  if (result.kind !== "found") notFound();
  const inv = result.invitation;
  const title = `${inv.hostNames} · ${celebrationLabel(inv)}`;
  const description = [celebrationLabel(inv), formatLongDate(inv.eventDate, inv.timezone, inv.locale), inv.venueName]
    .filter(Boolean)
    .join(" · ");
  const cover = inv.photos.find((p) => p.id === inv.coverPhotoId) ?? inv.photos[0];
  const image = cover && !cover.url.endsWith(".svg") ? new URL(cover.url, siteUrl()).toString() : undefined;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: invitationUrl(inv.publicId) },
    // Invitations are shared by link; keep them out of search results.
    robots: { index: false, follow: false },
    openGraph: {
      type: "website",
      url: invitationUrl(inv.publicId),
      title,
      description,
      siteName: "Gunita",
      ...(image ? { images: [{ url: image, alt: cover?.alt }] } : {}),
    },
    twitter: { card: image ? "summary_large_image" : "summary", title, description },
  };
}

export default async function InvitationPage({ params }: PageProps<"/i/[publicId]">) {
  const { publicId } = await params;
  const result = await load(publicId);
  if (result.kind !== "found") notFound();
  return <InvitationView invitation={result.invitation} demo={result.demo} />;
}
