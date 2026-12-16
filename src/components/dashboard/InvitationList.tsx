"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useCopy } from "@/components/editor/ShareLink";
import { celebrationLabel, EVENT_TYPE_ICONS } from "@/lib/invitation/event-types";
import { monogram } from "@/lib/invitation/monogram";
import { THEME_INFO } from "@/lib/invitation/themes";
import type { InvitationStatus, InvitationSummary } from "@/lib/invitations/types";

export type DashboardCard = InvitationSummary & {
  url: string;
  dateLabel: string;
  /** e.g. "in 17 days", "today", "2 months ago" */
  relative: string | null;
};


const STATUS = {
  draft: { label: "Draft", className: "bg-paper-warm text-ink-soft" },
  published: { label: "Published", className: "bg-green-100 text-green-900" },
  archived: { label: "Archived", className: "bg-line text-ink-soft" },
} as const;

type Filter = "all" | InvitationStatus;

function CopyLinkButton({ url }: { url: string }) {
  const input = useRef<HTMLInputElement>(null);
  const { state, copy } = useCopy(() => input.current);
  return (
    <span className="relative inline-flex">
      <input ref={input} readOnly value={url} aria-hidden tabIndex={-1} className="pointer-events-none absolute h-px w-px opacity-0" />
      <button type="button" onClick={() => copy(url)} className="rounded-full border border-line px-4 py-2 text-sm hover:border-ink/40">
        {state === "copied" ? "Copied!" : state === "failed" ? "Press Ctrl+C" : "Copy link"}
      </button>
      <span role="status" className="sr-only">
        {state === "copied" ? "Link copied" : ""}
      </span>
    </span>
  );
}

function Thumb({ inv }: { inv: DashboardCard }) {
  const colors = (THEME_INFO[inv.theme] ?? THEME_INFO.asul).colors;
  const swatch = { bg: colors.paperWarm, ink: colors.accent };
  return (
    <div className="inv-arch-outline shrink-0" style={{ ["--accent" as string]: swatch.ink }}>
      <div className="inv-arch flex h-28 w-[5.5rem] items-center justify-center overflow-hidden" style={{ background: swatch.bg, color: swatch.ink }}>
        {inv.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={inv.coverUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <span className="font-display text-2xl">{monogram(inv.hostNames) || EVENT_TYPE_ICONS[inv.eventType]}</span>
        )}
      </div>
    </div>
  );
}

export function InvitationList({ cards }: { cards: DashboardCard[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const counts = {
    all: cards.length,
    draft: cards.filter((c) => c.status === "draft").length,
    published: cards.filter((c) => c.status === "published").length,
    archived: cards.filter((c) => c.status === "archived").length,
  };
  const shown = filter === "all" ? cards : cards.filter((c) => c.status === filter);
  const tabs: [Filter, string][] = [
    ["all", "All"],
    ["published", "Published"],
    ["draft", "Drafts"],
    ["archived", "Archived"],
  ];

  return (
    <section aria-labelledby="your-invitations">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="your-invitations" className="font-display text-3xl">
          Your invitations
        </h2>
        <div role="tablist" aria-label="Filter invitations" className="flex max-w-full gap-1 overflow-x-auto rounded-full bg-paper-warm p-1 text-sm">
          {tabs.map(([key, label]) => (
            <button
              key={key}
              role="tab"
              type="button"
              aria-selected={filter === key}
              onClick={() => setFilter(key)}
              disabled={key !== "all" && counts[key] === 0}
              className="rounded-full px-3.5 py-1.5 whitespace-nowrap text-ink-soft disabled:opacity-40 aria-selected:bg-paper aria-selected:text-ink aria-selected:shadow-sm"
            >
              {label} <span className="text-xs">{counts[key]}</span>
            </button>
          ))}
        </div>
      </div>

      <ul className="mt-6 grid gap-4 md:grid-cols-2">
        {shown.map((inv) => {
          const status = STATUS[inv.status];
          return (
            <li key={inv.id} className="flex flex-col rounded-3xl border border-line bg-paper p-5 transition-shadow hover:shadow-[0_18px_40px_-28px_rgba(0,0,0,0.35)]">
              <div className="flex gap-5">
                <Thumb inv={inv} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[0.7rem] font-semibold tracking-[0.22em] text-accent uppercase">
                      <span aria-hidden className="mr-1.5">{EVENT_TYPE_ICONS[inv.eventType]}</span>
                      {celebrationLabel({ eventType: inv.eventType, celebrationName: inv.celebrationName ?? undefined })}
                    </p>
                    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${status.className}`}>{status.label}</span>
                  </div>
                  <p className="font-display mt-1 truncate text-2xl">{inv.hostNames || "Untitled invitation"}</p>
                  <p className="mt-1 text-sm text-ink-soft">
                    {inv.dateLabel}
                    {inv.relative ? <span className="ml-1.5 inline-block rounded-full bg-paper-warm px-2 py-0.5 text-xs whitespace-nowrap">{inv.relative}</span> : null}
                  </p>
                  <dl className="mt-3 flex gap-2 text-xs">
                    <div className="rounded-full bg-paper-warm px-2.5 py-1">
                      <dt className="sr-only">Responses</dt>
                      <dd>
                        <strong className="font-semibold text-ink">{inv.responses}</strong> {inv.responses === 1 ? "response" : "responses"}
                      </dd>
                    </div>
                    <div className="rounded-full bg-paper-warm px-2.5 py-1">
                      <dt className="sr-only">Guests attending</dt>
                      <dd>
                        <strong className="font-semibold text-ink">{inv.guestsAttending}</strong> attending
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
              <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
                <Link href={`/dashboard/invitations/${inv.id}`} className="rounded-full bg-ink px-4 py-2 text-sm font-medium text-paper hover:opacity-90">
                  Edit
                </Link>
                <Link href={`/dashboard/invitations/${inv.id}/rsvps`} className="rounded-full border border-line px-4 py-2 text-sm hover:border-ink/40">
                  RSVPs
                </Link>
                <Link href={`/dashboard/invitations/${inv.id}/guests`} className="rounded-full border border-line px-4 py-2 text-sm hover:border-ink/40">
                  Guest list
                </Link>
                {inv.status === "published" ? (
                  <>
                    <a href={inv.url} target="_blank" rel="noopener noreferrer" className="rounded-full border border-line px-4 py-2 text-sm hover:border-ink/40">
                      Open ↗
                    </a>
                    <CopyLinkButton url={inv.url} />
                  </>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
