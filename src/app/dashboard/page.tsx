import type { Metadata } from "next";
import { connection } from "next/server";
import { DateTime } from "luxon";
import Link from "next/link";
import { Wordmark } from "@/components/brand/Wordmark";
import { AccountMenu } from "@/components/dashboard/AccountMenu";
import { InvitationList, type DashboardCard } from "@/components/dashboard/InvitationList";
import { NewInvitationButton, NewInvitationInline } from "@/components/dashboard/NewInvitationDialog";
import { api } from "@/lib/api/client";
import { requireUser } from "@/lib/auth/session";
import { invitationUrl } from "@/lib/env";
import { celebrationLabel, EVENT_TYPE_ICONS } from "@/lib/invitation/event-types";
import type { InvitationSummary } from "@/lib/invitations/types";

export const metadata: Metadata = { title: "Dashboard", robots: { index: false } };
// Signed-in only: the whole page depends on the session.
export const instant = false;

/** The current time for this request ("today" and countdowns are per request). */
async function requestTime(): Promise<number> {
  await connection();
  return Date.now();
}

/** Days from today to the event date, counted in the event's own timezone. */
function daysUntil(date: string, zone: string, now: number): number {
  const today = DateTime.fromMillis(now, { zone }).startOf("day");
  return Math.round(DateTime.fromISO(date, { zone }).startOf("day").diff(today, "days").days);
}

function relativeLabel(days: number): string {
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days > 1) return days > 60 ? `in ${Math.round(days / 30)} months` : `in ${days} days`;
  return "has passed";
}

function greeting(now: number): string {
  const hour = DateTime.fromMillis(now, { zone: "Asia/Manila" }).hour;
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

export default async function DashboardPage() {
  const { user, session } = await requireUser();
  const { invitations } = await api<{ invitations: InvitationSummary[] }>("/v1/invitations", { session });
  const now = await requestTime();

  const cards: DashboardCard[] = invitations.map((inv) => {
    const days = inv.eventDate ? daysUntil(inv.eventDate, inv.timezone, now) : null;
    return {
      ...inv,
      url: invitationUrl(inv.publicId),
      dateLabel: inv.eventDate
        ? DateTime.fromISO(inv.eventDate, { zone: inv.timezone }).setLocale("en-PH").toLocaleString(DateTime.DATE_FULL)
        : "No date yet",
      relative: days === null ? null : relativeLabel(days),
    };
  });

  const upcoming = invitations
    .filter((inv) => inv.status !== "archived" && inv.eventDate)
    .map((inv) => ({ inv, days: daysUntil(inv.eventDate!, inv.timezone, now) }))
    .filter((x) => x.days >= 0)
    .sort((a, b) => a.days - b.days)[0];

  const stats = [
    { label: "Invitations", value: invitations.filter((i) => i.status !== "archived").length },
    { label: "Published", value: invitations.filter((i) => i.status === "published").length },
    { label: "Responses", value: invitations.reduce((n, i) => n + i.responses, 0) },
    { label: "Guests attending", value: invitations.reduce((n, i) => n + i.guestsAttending, 0) },
  ];
  const firstName = user.displayName?.split(" ")[0];

  return (
    <div className="min-h-dvh bg-paper" data-theme="asul">
      {/* Header on a woven band */}
      <header className="inv-weave border-b border-line">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4">
          <Link href="/dashboard" className="text-ink">
            <Wordmark className="text-2xl" />
          </Link>
          <AccountMenu name={user.displayName} email={user.email} />
        </div>
        <div className="mx-auto max-w-6xl px-6 pt-6 pb-10">
          <p className="text-sm tracking-[0.2em] text-accent uppercase">{greeting(now)}</p>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
            <h1 className="font-display text-5xl font-medium">{firstName ? `Hi, ${firstName}` : "Welcome"}</h1>
            {invitations.length > 0 ? <NewInvitationButton /> : null}
          </div>
          <div aria-hidden className="inv-band mt-6 w-48" />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
        {invitations.length === 0 ? (
          <section aria-labelledby="start" className="mx-auto max-w-3xl rounded-3xl border border-line bg-paper p-8 text-center sm:p-10">
            <h2 id="start" className="font-display text-4xl">
              Let&apos;s make your first invitation
            </h2>
            <p className="mx-auto mt-2 max-w-md text-ink-soft">
              Choose what you&apos;re celebrating. You&apos;ll get a private draft to fill in, then one link to share with
              every guest.
            </p>
            <div className="mt-8 text-left">
              <NewInvitationInline />
            </div>
          </section>
        ) : (
          <>
            {/* Overview */}
            <section aria-label="Overview" className="grid gap-4 lg:grid-cols-[1fr_1.1fr]">
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2">
                {stats.map((s) => (
                  <div key={s.label} className="flex flex-col justify-between gap-3 rounded-2xl border border-line bg-paper p-4">
                    <dt className="text-xs tracking-[0.14em] text-ink-soft uppercase">{s.label}</dt>
                    <dd className="font-display text-5xl leading-none">{s.value}</dd>
                  </div>
                ))}
              </dl>
              <div className="relative overflow-hidden rounded-3xl bg-ink p-6 text-paper sm:p-8">
                <p className="text-xs tracking-[0.22em] text-paper/70 uppercase">Next up</p>
                {upcoming ? (
                  <>
                    <p className="font-display mt-3 text-3xl">
                      <span aria-hidden className="mr-2">{EVENT_TYPE_ICONS[upcoming.inv.eventType]}</span>
                      {upcoming.inv.hostNames || "Untitled invitation"}
                    </p>
                    <p className="mt-1 text-paper/75">
                      {celebrationLabel({ eventType: upcoming.inv.eventType, celebrationName: upcoming.inv.celebrationName ?? undefined })} ·{" "}
                      {cards.find((c) => c.id === upcoming.inv.id)?.dateLabel}
                    </p>
                    <p className="mt-6 flex items-baseline gap-2">
                      <span className="font-display text-7xl leading-none">{upcoming.days}</span>
                      <span className="text-paper/75">{upcoming.days === 1 ? "day to go" : "days to go"}</span>
                    </p>
                    <div className="mt-6 flex flex-wrap gap-2">
                      <Link href={`/dashboard/invitations/${upcoming.inv.id}`} className="rounded-full bg-paper px-4 py-2 text-sm font-medium text-ink">
                        Edit
                      </Link>
                      <Link href={`/dashboard/invitations/${upcoming.inv.id}/rsvps`} className="rounded-full border border-paper/30 px-4 py-2 text-sm">
                        {upcoming.inv.responses} RSVPs
                      </Link>
                    </div>
                  </>
                ) : (
                  <p className="mt-3 text-paper/80">No upcoming events. Set a date in one of your invitations to see a countdown here.</p>
                )}
                {/* Woven corner ornament */}
                <div aria-hidden className="inv-band absolute right-6 bottom-6 w-24 rotate-[-12deg] opacity-30 [--accent:#ffffff]" />
              </div>
            </section>

            <div className="mt-12">
              <InvitationList cards={cards} />
            </div>
          </>
        )}
      </main>
    </div>
  );
}
