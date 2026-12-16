import Link from "next/link";
import type { PublicInvitation, Section } from "@/lib/invitation/schema";
import { guestLabels } from "@/lib/invitation/labels";
import { formatLongDate, formatShortDate, rsvpDeadlineMs } from "@/lib/invitation/time";
import { monogram } from "@/lib/invitation/monogram";
import { celebrationLine } from "@/lib/invitation/event-types";
import { slidePhotos } from "@/lib/invitation/slides";
import { Wordmark } from "@/components/brand/Wordmark";
import { InvitationShell } from "./InvitationShell";
import {
  AttireSection,
  ClosingSection,
  EntourageSection,
  FaqSection,
  GiftSection,
  TextSection,
  MapSection,
  ScheduleSection,
  WelcomeSection,
  hasMapsScreen,
  mapsScreenId,
  type SectionContext,
} from "./sections";

function renderSection(section: Section, ctx: SectionContext) {
  switch (section.type) {
    case "welcome":
      return <WelcomeSection key={section.id} section={section} ctx={ctx} />;
    case "schedule":
      return <ScheduleSection key={section.id} section={section} ctx={ctx} />;
    case "entourage":
      return <EntourageSection key={section.id} section={section} ctx={ctx} />;
    case "attire":
      return <AttireSection key={section.id} section={section} ctx={ctx} />;
    case "faq":
      return <FaqSection key={section.id} section={section} ctx={ctx} />;
    case "map":
      return <MapSection key={section.id} section={section} ctx={ctx} />;
    case "text":
      return <TextSection key={section.id} section={section} ctx={ctx} />;
    case "gift":
      return <GiftSection key={section.id} section={section} ctx={ctx} />;
    case "closing":
      return <ClosingSection key={section.id} section={section} ctx={ctx} />;
  }
}

/** True when a section has something to show; empty sections are omitted. */
function hasContent(section: Section): boolean {
  switch (section.type) {
    case "schedule":
    case "faq":
      return section.content.items.length > 0;
    case "entourage":
      return section.content.groups.some((g) => g.rows.some((r) => r.left || r.right));
    case "attire":
      return Boolean(section.content.intro) || section.content.groups.length > 0;
    case "text":
      return Boolean(section.content.text?.trim()) || (section.content.photoIds?.length ?? 0) > 0;
    case "gift":
      return section.content.message.trim().length > 0;
    case "closing":
      return Boolean(section.content.message || section.content.names || section.content.signoff);
    default:
      return true;
  }
}

export function InvitationView({ invitation, demo = false }: { invitation: PublicInvitation; demo?: boolean }) {
  const labels = guestLabels(invitation.locale);
  const sections = invitation.sections.filter((s) => s.isVisible && hasContent(s));
  // Screens in page order. A Location section with maps adds its map screen.
  const screens = sections.flatMap((s) =>
    s.type === "map" && hasMapsScreen(s)
      ? [{ id: s.id, title: s.title }, { id: mapsScreenId(s.id), title: labels.mapTitle }]
      : [{ id: s.id, title: s.title }],
  );
  const initials = monogram(invitation.hostNames);
  const ctx: SectionContext = {
    invitation,
    labels,
    photos: new Map(invitation.photos.map((p) => [p.id, p])),
    numbers: new Map(screens.map((s, i) => [s.id, String(i + 1).padStart(2, "0")])),
    // The cover is woven, so screens alternate paper / woven starting with paper.
    tones: new Map(screens.map((s, i) => [s.id, i % 2 === 0 ? "paper" : "warm"])),
    initials,
  };
  const shortDate = formatShortDate(invitation.eventDate, invitation.timezone, invitation.locale);
  const deadline = invitation.rsvp.deadline ? formatShortDate(invitation.rsvp.deadline, invitation.timezone, invitation.locale) : null;

  return (
    <div data-theme={invitation.theme} lang={invitation.locale === "fil" ? "fil" : "en"} className="bg-paper text-ink">
      <InvitationShell
        hostNames={invitation.hostNames}
        initials={initials}
        celebrationLine={celebrationLine(invitation)}
        welcomeMessage={invitation.welcomeMessage}
        slides={slidePhotos(invitation)}
        slideshow={invitation.slideshow ?? true}
        nav={screens}
        labels={labels}
        longDate={formatLongDate(invitation.eventDate, invitation.timezone, invitation.locale)}
        shortDate={shortDate}
        deadlineText={`${labels.kindlyReply} · ${deadline ?? shortDate} · `}
        rsvp={{
          publicId: invitation.publicId,
          enabled: invitation.rsvp.enabled,
          closesAtMs: invitation.rsvp.deadline ? rsvpDeadlineMs(invitation.rsvp.deadline, invitation.timezone) : undefined,
          partySizeLimit: invitation.rsvp.partySizeLimit,
          guestListOnly: invitation.rsvp.guestListOnly ?? false,
          askContact: invitation.rsvp.askContact,
          askMessage: invitation.rsvp.askMessage,
          demo,
        }}
      >
        {sections.map((section) => renderSection(section, ctx))}
        <footer className="inv-weave px-6 py-14 text-center text-sm text-ink-soft">
          <div aria-hidden className="inv-band mx-auto mb-8 w-40" />
          <p>
            {labels.madeWith}{" "}
            <Link href="/" className="text-ink">
              <Wordmark className="text-lg" />
            </Link>
          </p>
          <p className="mt-3 flex justify-center gap-6">
            <Link href="/privacy" className="hover:underline">
              {labels.privacy}
            </Link>
            <Link href="/" className="hover:underline">
              {labels.about}
            </Link>
          </p>
        </footer>
      </InvitationShell>
    </div>
  );
}
