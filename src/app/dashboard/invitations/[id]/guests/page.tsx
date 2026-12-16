import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/brand/Wordmark";
import { GuestListManager } from "@/components/dashboard/GuestListManager";
import { requireUser } from "@/lib/auth/session";
import { loadGuests, loadInvitation } from "@/lib/invitations/server";

export const metadata: Metadata = { title: "Guest list", robots: { index: false } };
export const instant = false;

export default async function GuestsPage({ params }: PageProps<"/dashboard/invitations/[id]/guests">) {
  const { session } = await requireUser();
  const { id } = await params;
  const invitation = await loadInvitation(session, id);
  const guests = await loadGuests(session, invitation.id);

  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <Link href="/dashboard" className="text-ink-soft hover:text-ink">
          ← <Wordmark className="text-xl" />
        </Link>
        <div className="flex flex-wrap gap-2">
          <Link href={`/dashboard/invitations/${invitation.id}`} className="rounded-full border border-line px-4 py-2 text-sm hover:bg-paper-warm">
            Edit invitation
          </Link>
          <Link href={`/dashboard/invitations/${invitation.id}/rsvps`} className="rounded-full border border-line px-4 py-2 text-sm hover:bg-paper-warm">
            RSVPs
          </Link>
        </div>
      </header>

      <h1 className="font-display mt-8 text-4xl font-medium">Guest list</h1>
      <p className="mt-1 text-ink-soft">{invitation.content.hostNames || "Untitled invitation"}</p>

      <GuestListManager invitationId={invitation.id} guests={guests} guestListOnly={invitation.content.rsvp.guestListOnly ?? false} />
    </main>
  );
}
