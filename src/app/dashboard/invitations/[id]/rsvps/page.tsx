import type { Metadata } from "next";
import Link from "next/link";
import { Wordmark } from "@/components/brand/Wordmark";
import { requireUser } from "@/lib/auth/session";
import { loadInvitation, loadRsvps } from "@/lib/invitations/server";
import { DeleteRsvpButton } from "./DeleteRsvpButton";

export const metadata: Metadata = { title: "RSVPs", robots: { index: false } };
export const instant = false;

const dateFormat = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" });

export default async function RsvpsPage({ params }: PageProps<"/dashboard/invitations/[id]/rsvps">) {
  const { session } = await requireUser();
  const { id } = await params;
  const invitation = await loadInvitation(session, id);
  const rsvps = await loadRsvps(session, invitation.id);
  const yes = rsvps.filter((r) => r.attending);
  const guests = yes.reduce((sum, r) => sum + r.partySize, 0);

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
          <Link href={`/dashboard/invitations/${invitation.id}/guests`} className="rounded-full border border-line px-4 py-2 text-sm hover:bg-paper-warm">
            Guest list
          </Link>
          {rsvps.length > 0 ? (
            <a href={`/dashboard/invitations/${invitation.id}/rsvps.csv`} className="rounded-full bg-ink px-4 py-2 text-sm text-paper hover:opacity-90">
              Download CSV
            </a>
          ) : null}
        </div>
      </header>

      <h1 className="font-display mt-8 text-4xl font-medium">RSVPs</h1>
      <p className="mt-1 text-ink-soft">{invitation.content.hostNames || "Untitled invitation"}</p>

      <dl className="mt-6 grid grid-cols-3 gap-3">
        {[
          ["Responses", rsvps.length],
          ["Attending", `${guests} ${guests === 1 ? "guest" : "guests"}`],
          ["Can't attend", rsvps.length - yes.length],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-line p-4">
            <dt className="text-sm text-ink-soft">{label}</dt>
            <dd className="font-display mt-1 text-3xl">{value}</dd>
          </div>
        ))}
      </dl>

      {rsvps.length === 0 ? (
        <p className="mt-8 rounded-xl border border-dashed border-line p-8 text-center text-ink-soft">
          No responses yet. Share your invitation link to start collecting RSVPs.
        </p>
      ) : (
        <div className="mt-8 overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Guest responses</caption>
            <thead className="bg-paper-warm text-ink-soft">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Name</th>
                <th scope="col" className="px-4 py-3 font-medium">Attending</th>
                <th scope="col" className="px-4 py-3 font-medium">Party</th>
                <th scope="col" className="px-4 py-3 font-medium">Contact</th>
                <th scope="col" className="px-4 py-3 font-medium">Message</th>
                <th scope="col" className="px-4 py-3 font-medium">Received</th>
                <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rsvps.map((r) => (
                <tr key={r.id} className="align-top">
                  <td className="px-4 py-3 font-medium">
                    {r.guestName}
                    {r.companions.length > 0 ? (
                      <span className="block font-normal text-ink-soft">With {r.companions.join("; ")}</span>
                    ) : null}
                    {invitation.content.rsvp.guestListOnly && !r.onGuestList ? (
                      <span className="block text-xs font-normal text-ink-soft">Not on your guest list</span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">{r.attending ? "Yes" : "No"}</td>
                  <td className="px-4 py-3">{r.attending ? r.partySize : "—"}</td>
                  <td className="px-4 py-3 break-all">{r.contact ?? "—"}</td>
                  <td className="max-w-xs px-4 py-3 whitespace-pre-line">{r.message ?? "—"}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-ink-soft">{dateFormat.format(new Date(r.createdAt))}</td>
                  <td className="px-4 py-3">
                    <DeleteRsvpButton invitationId={invitation.id} rsvpId={r.id} name={r.guestName} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
