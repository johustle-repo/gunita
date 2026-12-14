import { attirePhotoIds, type AttireGroup, type EntourageGroup, type Photo, type PublicInvitation, type SectionOf } from "@/lib/invitation/schema";
import { shadesOf } from "@/lib/invitation/shades";
import { parseEmphasis } from "@/lib/invitation/emphasis";
import { fill, type GuestLabels } from "@/lib/invitation/labels";
import {
  dateParts,
  eventEnd,
  eventInstant,
  formatLongDate,
  formatShortDate,
  formatTime,
  zoneLabel,
} from "@/lib/invitation/time";
import { MonogramSeal, RsvpButton } from "./InvitationShell";
import { AddToCalendar, CopyText, Countdown } from "./widgets";
import { LazyOsmMap } from "@/components/maps/LazyOsmMap";
import { RouteConnector } from "@/components/maps/RouteConnector";
import { directionLinks, directionsBetween, locationVenues, type LocationVenue } from "@/lib/invitation/maps";
import type { MapPin } from "@/components/maps/OsmMap";

export type SectionContext = {
  invitation: PublicInvitation;
  labels: GuestLabels;
  photos: Map<string, Photo>;
  /** "01", "02"… per screen id, and alternating background tones. */
  numbers: Map<string, string>;
  tones: Map<string, "paper" | "warm">;
  initials: string;
};

// ------------------------------------------------------------------ helpers

/** Plain text with paragraph/line breaks and *script emphasis*. Never HTML. */
export function RichText({ text, className }: { text: string; className?: string }) {
  const paragraphs = text.split(/\n{2,}/);
  return (
    <div className={className}>
      {paragraphs.map((paragraph, p) => (
        <p key={p} className={p > 0 ? "mt-4" : undefined}>
          {paragraph.split("\n").map((line, l) => (
            <span key={l}>
              {l > 0 ? <br /> : null}
              {parseEmphasis(line).map((segment, s) =>
                segment.emphasis ? (
                  <em key={s} className="font-script px-0.5 text-[1.45em] leading-none text-accent not-italic">
                    {segment.text}
                  </em>
                ) : (
                  <span key={s}>{segment.text}</span>
                ),
              )}
            </span>
          ))}
        </p>
      ))}
    </div>
  );
}

function PhotoImg({ photo, className }: { photo: Photo; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={photo.url}
      alt={photo.alt}
      loading="lazy"
      decoding="async"
      className={className}
      style={{ objectPosition: `${photo.focalX}% ${photo.focalY}%` }}
    />
  );
}

/**
 * One screen of the invitation: an outlined number, a left-aligned title, an
 * optional arched photo beside it, and a woven band underneath.
 */
function SectionFrame({
  id,
  ctx,
  title,
  eyebrow,
  photo,
  photoFit = "cover",
  hideTitle = false,
  children,
}: {
  id: string;
  ctx: SectionContext;
  title: string;
  eyebrow?: string;
  /** Large arched picture on the left, laid out like the cover. */
  photo?: Photo;
  /** "contain" shows the whole picture (illustrations with lettering); "cover" fills the arch. */
  photoFit?: "cover" | "contain";
  hideTitle?: boolean;
  children: React.ReactNode;
}) {
  const number = ctx.numbers.get(id);
  const tone = ctx.tones.get(id) === "warm" ? "inv-weave" : "bg-paper";
  if (photo && !hideTitle) {
    return (
      <section
        id={id}
        data-section
        aria-labelledby={`${id}-h`}
        className={`flex min-h-svh snap-start flex-col justify-center px-6 pt-24 pb-20 sm:px-10 ${tone}`}
      >
        <div className="mx-auto grid w-full max-w-6xl items-center gap-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)] lg:gap-20">
          <div className="inv-arch-outline mx-auto w-[min(100%,22rem)] lg:w-full lg:max-w-[26rem]">
            <div className="inv-arch relative aspect-[4/5] overflow-hidden bg-paper shadow-[0_30px_60px_-30px_rgba(0,0,0,0.45)]">
              {photoFit === "contain" ? (
                <>
                  {/* A soft, blurred copy fills the arch around pictures that are not portrait-shaped. */}
                  <PhotoImg photo={{ ...photo, alt: "" }} className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-2xl" />
                  {/* Inset below the arch's curve so an illustration's edges and lettering stay visible. */}
                  <PhotoImg photo={photo} className="absolute inset-x-[7%] top-[16%] h-[79%] w-[86%] object-contain drop-shadow-sm" />
                </>
              ) : (
                <PhotoImg photo={photo} className="absolute inset-0 h-full w-full object-cover" />
              )}
            </div>
          </div>
          <div className="min-w-0">
            <div className="mb-8 flex items-end gap-4 sm:gap-6">
              {number ? (
                <span aria-hidden className="inv-num">
                  {number}
                </span>
              ) : null}
              <div className="pb-1">
                {eyebrow ? <p className="text-xs font-medium tracking-[0.28em] text-accent uppercase">{eyebrow}</p> : null}
                <h2 id={`${id}-h`} tabIndex={-1} className="font-display text-4xl leading-tight font-medium outline-none sm:text-5xl">
                  {title}
                </h2>
              </div>
            </div>
            <div aria-hidden className="inv-band mb-10 w-full max-w-[14rem]" />
            {children}
          </div>
        </div>
      </section>
    );
  }
  return (
    <section
      id={id}
      data-section
      aria-labelledby={`${id}-h`}
      // One screen per section, scrolling settles at each start (see .inv-root).
      className={`flex min-h-svh snap-start flex-col justify-center px-6 pt-24 pb-20 sm:px-10 ${tone}`}
    >
      <div className="mx-auto w-full max-w-4xl">
        {hideTitle ? (
          <h2 id={`${id}-h`} tabIndex={-1} className="sr-only">
            {title}
          </h2>
        ) : (
          <div className="mb-10 flex items-end gap-4 sm:gap-6">
            {number ? (
              <span aria-hidden className="inv-num">
                {number}
              </span>
            ) : null}
            <div className="pb-1">
              {eyebrow ? <p className="text-xs font-medium tracking-[0.28em] text-accent uppercase">{eyebrow}</p> : null}
              <h2 id={`${id}-h`} tabIndex={-1} className="font-display text-4xl leading-tight font-medium outline-none sm:text-5xl">
                {title}
              </h2>
            </div>
          </div>
        )}
        {hideTitle ? null : <div aria-hidden className="inv-band mb-12 w-full max-w-[14rem]" />}
        {children}
      </div>
    </section>
  );
}

const sectionPhoto = (ctx: SectionContext, id?: string) => (id ? ctx.photos.get(id) : undefined);

/** Two card columns, or one on laptops when a photo takes the left half. */
const cardCols = (photo?: Photo) => (photo ? "sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2" : "sm:grid-cols-2");

const pill =
  "inline-flex items-center gap-1.5 rounded-full border border-ink/20 bg-paper px-4 py-2 text-sm hover:border-accent hover:text-accent";

// ------------------------------------------------------------------ welcome: save the date

export function WelcomeSection({ section, ctx }: { section: SectionOf<"welcome">; ctx: SectionContext }) {
  const { invitation: inv, labels } = ctx;
  const start = eventInstant(inv.eventDate, inv.startTime, inv.timezone);
  const end = eventEnd(inv.eventDate, inv.startTime, inv.endTime, inv.timezone);
  const parts = dateParts(inv.eventDate, inv.timezone, inv.locale);
  const photo = sectionPhoto(ctx, section.heroPhotoId);
  return (
    <SectionFrame id={section.id} ctx={ctx} title={section.title} eyebrow={labels.saveTheDate} photo={photo}>
      <div className={`grid items-center gap-10 md:grid-cols-[auto_1fr] md:gap-14 ${photo ? "lg:grid-cols-1 lg:gap-8 xl:grid-cols-[auto_1fr] xl:gap-10" : ""}`}>
        {/* Calendar leaf */}
        <div className={`mx-auto w-56 overflow-hidden rounded-2xl ${photo ? "lg:mx-0" : ""} border border-line bg-paper text-center shadow-[0_20px_40px_-25px_rgba(0,0,0,0.4)]`}>
          <p className="bg-accent py-2.5 text-sm font-medium tracking-[0.25em] text-accent-ink uppercase">{parts.month}</p>
          <p className="font-display pt-4 text-[5.5rem] leading-none">{parts.day}</p>
          <p className="pt-2 text-sm tracking-[0.2em] text-ink-soft uppercase">{parts.weekday}</p>
          <p className="pt-1 pb-5 text-sm text-ink-soft">{parts.year}</p>
        </div>
        <div className="text-center md:text-left">
          <p className="font-script text-4xl text-accent sm:text-5xl">{labels.youreInvited}</p>
          <p className="font-display mt-3 text-2xl">
            {formatTime(inv.eventDate, inv.startTime, inv.timezone, inv.locale)}
            {inv.endTime ? ` – ${formatTime(inv.eventDate, inv.endTime, inv.timezone, inv.locale)}` : ""}
          </p>
          {inv.venueName ? <p className="mt-1 text-lg text-ink-soft">{inv.venueName}</p> : null}
          <div className="mt-8 flex justify-center md:justify-start">
            <Countdown startMs={start.toMillis()} endMs={end.toMillis()} labels={labels} />
          </div>
          <div className="mt-8 flex flex-col items-center gap-3 md:items-start">
            <RsvpButton id="rsvp-inline" />
            {inv.rsvp.enabled && inv.rsvp.deadline ? (
              <p className="text-sm text-ink-soft">
                {fill(labels.rsvpBy, { date: formatShortDate(inv.rsvp.deadline, inv.timezone, inv.locale) })}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </SectionFrame>
  );
}

// ------------------------------------------------------------------ schedule: timeline

export function ScheduleSection({ section, ctx }: { section: SectionOf<"schedule">; ctx: SectionContext }) {
  const { invitation: inv, labels } = ctx;
  const items = section.content.items;
  if (items.length === 0) return null;
  const dates = [...new Set(items.map((item) => item.date))].sort();
  return (
    <SectionFrame id={section.id} ctx={ctx} title={section.title} photo={sectionPhoto(ctx, section.heroPhotoId)}>
      {dates.map((date) => (
        <div key={date} className="mb-12 last:mb-0">
          {dates.length > 1 || date !== inv.eventDate ? (
            <p className="mb-6 inline-block rounded-full bg-paper-warm px-4 py-1.5 text-sm tracking-[0.06em]">
              {formatLongDate(date, inv.timezone, inv.locale)}
            </p>
          ) : null}
          <ol className="relative ml-2 border-l border-accent/35 sm:ml-36">
            {items
              .filter((item) => item.date === date)
              .map((item) => (
                <li key={item.id} className="relative pb-10 pl-8 last:pb-0">
                  <span aria-hidden className="absolute top-2 -left-[7px] h-3.5 w-3.5 rotate-45 border border-accent bg-paper" />
                  <p className="font-display text-lg text-accent tabular-nums sm:absolute sm:top-0 sm:-left-36 sm:w-28 sm:text-right sm:text-xl">
                    {formatTime(item.date, item.startTime, inv.timezone, inv.locale)}
                    {item.endTime ? (
                      <span className="block text-sm text-ink-soft">
                        {labels.to} {formatTime(item.date, item.endTime, inv.timezone, inv.locale)}
                      </span>
                    ) : null}
                  </p>
                  <div className="mt-2 rounded-2xl border border-line bg-paper p-5 sm:mt-0">
                    <h3 className="font-display text-2xl">
                      {item.icon ? <span aria-hidden className="mr-2 text-xl">{item.icon}</span> : null}
                      {item.label}
                    </h3>
                    {item.description ? <RichText text={item.description} className="mt-2 leading-relaxed text-ink-soft" /> : null}
                    {item.venueName || item.address ? (
                      <p className="mt-3 flex items-start gap-1.5 text-sm">
                        <svg aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                          <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z" />
                          <circle cx="12" cy="9.5" r="2.5" />
                        </svg>
                        {[item.venueName, item.address].filter(Boolean).join(", ")}
                      </p>
                    ) : null}
                    <div className="mt-4 flex flex-wrap gap-2">
                      <AddToCalendar
                        labels={labels}
                        summaryClassName={pill}
                        event={{
                          uid: `${inv.publicId}-${item.id}`,
                          title: `${item.label} — ${inv.hostNames}`,
                          date: item.date,
                          startTime: item.startTime,
                          endTime: item.endTime,
                          timezone: inv.timezone,
                          location: [item.venueName, item.address].filter(Boolean).join(", ") || undefined,
                        }}
                      />
                      {item.directionsUrl ? (
                        <a href={item.directionsUrl} target="_blank" rel="noopener noreferrer" className={pill}>
                          {labels.directions}
                        </a>
                      ) : null}
                      {item.lodgingUrl ? (
                        <a href={item.lodgingUrl} target="_blank" rel="noopener noreferrer" className={pill}>
                          {labels.whereToStay}
                        </a>
                      ) : null}
                    </div>
                  </div>
                </li>
              ))}
          </ol>
        </div>
      ))}
      <p className="mt-10 text-xs text-ink-soft">
        {fill(labels.timesShownIn, { zone: `${inv.timezone.replace("_", " ")} (${zoneLabel(inv.eventDate, inv.startTime, inv.timezone)})` })}
      </p>
    </SectionFrame>
  );
}

// ------------------------------------------------------------------ entourage: cards

function GroupLabel({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="flex items-center justify-center gap-2 text-[0.72rem] font-semibold tracking-[0.26em] text-accent uppercase">
      <span aria-hidden className="h-1.5 w-1.5 rotate-45 bg-accent/70" />
      {children}
      <span aria-hidden className="h-1.5 w-1.5 rotate-45 bg-accent/70" />
    </h3>
  );
}

function EntourageGroupView({ group, full }: { group: EntourageGroup; full: boolean }) {
  const rows = group.rows.filter((row) => row.left || row.right);
  if (rows.length === 0) return null;
  // A full-width list of four or more names flows into two columns (e.g. each family's parents side by side).
  const twoCols = full && group.layout === "list" && rows.length >= 4;
  return (
    <div className={`rounded-2xl border border-line bg-paper p-6 text-center ${full ? "col-span-full" : ""}`}>
      <GroupLabel>{group.title}</GroupLabel>
      <ul
        className={`mt-4 ${
          group.layout === "pairs" ? "space-y-3" : twoCols ? "mx-auto max-w-2xl gap-x-10 sm:columns-2 [&>li]:break-inside-avoid [&>li]:py-1" : "space-y-1.5"
        }`}
      >
        {rows.map((row) =>
          group.layout === "pairs" ? (
            <li key={row.id}>
              {row.label ? (
                <span className="mb-1 inline-block rounded-full bg-paper-warm px-2.5 py-0.5 text-[0.7rem] tracking-[0.14em] text-ink-soft uppercase">
                  {row.label}
                </span>
              ) : null}
              <p className="font-display text-lg">
                {[row.left, row.right].filter(Boolean).join(" & ")}
              </p>
            </li>
          ) : (
            <li key={row.id} className="font-display text-lg">
              {row.left}
            </li>
          ),
        )}
      </ul>
    </div>
  );
}

export function EntourageSection({ section, ctx }: { section: SectionOf<"entourage">; ctx: SectionContext }) {
  if (section.content.groups.every((g) => g.rows.length === 0)) return null;
  const photo = sectionPhoto(ctx, section.heroPhotoId);
  const groups = section.content.groups.filter((g) => g.rows.some((r) => r.left || r.right));
  // Half-width cards pair up in order; one left without a partner takes the whole row.
  const full = new Set<string>();
  let run: string[] = [];
  const closeRun = () => {
    if (run.length % 2 === 1) full.add(run[run.length - 1]);
    run = [];
  };
  for (const g of groups) {
    if (g.width === "half") run.push(g.id);
    else {
      closeRun();
      full.add(g.id);
    }
  }
  closeRun();
  return (
    <SectionFrame id={section.id} ctx={ctx} title={section.title} photo={photo}>
      <div className={`grid grid-cols-1 gap-4 ${cardCols(photo)}`}>
        {groups.map((group) => (
          <EntourageGroupView key={group.id} group={group} full={full.has(group.id)} />
        ))}
      </div>
    </SectionFrame>
  );
}

// ------------------------------------------------------------------ attire: palette cards

function ColorShades({ name, hex }: { name: string; hex: string }) {
  return (
    <li className="grid grid-cols-[6.5rem_1fr] items-center gap-3">
      <p className="text-sm leading-tight text-ink-soft">{name}</p>
      <div className="flex h-9 overflow-hidden rounded-lg shadow-[0_0_0_1px_rgba(0,0,0,0.06)]">
        {shadesOf(hex).map((shade) => (
          <span key={shade.hex} aria-hidden className="relative flex-1" style={{ backgroundColor: shade.hex }}>
            {shade.isBase ? (
              // The host's exact pick, marked with the diamond used across the invitation.
              <span className="absolute top-1/2 left-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rotate-45 border border-black/20 bg-white" />
            ) : null}
          </span>
        ))}
      </div>
    </li>
  );
}

function AttireGroupView({ group, samples, labels }: { group: AttireGroup; samples: Photo[]; labels: GuestLabels }) {
  return (
    <div className="flex flex-col rounded-2xl border border-line bg-paper p-6">
      <p className="font-display text-2xl">{group.label}</p>
      {group.dressCode ? (
        <p className="mt-2 self-start rounded-full bg-paper-warm px-3 py-1 text-xs tracking-[0.1em] text-ink-soft uppercase">{group.dressCode}</p>
      ) : null}
      {group.note ? <RichText text={group.note} className="mt-3 text-sm leading-relaxed text-ink-soft" /> : null}
      {group.colors.length > 0 ? (
        <>
          <p className="sr-only">{fill(labels.attireShades, { colors: group.colors.map((c) => c.name).join(", ") })}</p>
          <ul className="mt-5 space-y-2.5">
            {group.colors.map((color) => (
              <ColorShades key={color.name + color.hex} name={color.name} hex={color.hex} />
            ))}
          </ul>
        </>
      ) : null}
      {samples.length > 0 ? (
        <ul className={`mt-6 grid gap-3 ${samples.length === 1 ? "grid-cols-1" : samples.length === 2 || samples.length === 4 ? "grid-cols-2" : "grid-cols-3"}`}>
          {samples.map((photo) => (
            <li key={photo.id}>
              <a
                href={photo.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block overflow-hidden rounded-xl border border-line bg-paper-warm transition-shadow hover:shadow-[0_12px_30px_-18px_rgba(0,0,0,0.45)]"
                aria-label={`${photo.alt || labels.dressSample} (${labels.opensFullSize})`}
              >
                <PhotoImg photo={photo} className={`block w-full object-contain ${samples.length === 1 ? "max-h-80" : "aspect-[3/4]"}`} />
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function AttireSection({ section, ctx }: { section: SectionOf<"attire">; ctx: SectionContext }) {
  const { intro, groups } = section.content;
  if (!intro && groups.length === 0) return null;
  const feature = sectionPhoto(ctx, section.heroPhotoId);
  return (
    <SectionFrame id={section.id} ctx={ctx} title={section.title} photo={feature} photoFit="contain">
      {intro ? <RichText text={intro} className="max-w-xl text-lg leading-relaxed" /> : null}
      {/* Beside the picture there is room for one card per row on laptops. */}
      <div className={`mt-8 grid gap-4 ${cardCols(feature)}`}>
        {groups.map((group) => (
          <AttireGroupView
            key={group.id}
            group={group}
            labels={ctx.labels}
            samples={attirePhotoIds(group)
              .map((id) => ctx.photos.get(id))
              .filter((p): p is Photo => !!p)}
          />
        ))}
      </div>
    </SectionFrame>
  );
}

// ------------------------------------------------------------------ before you go: note cards

export function FaqSection({ section, ctx }: { section: SectionOf<"faq">; ctx: SectionContext }) {
  const items = section.content.items;
  if (items.length === 0) return null;
  const photo = sectionPhoto(ctx, section.heroPhotoId);
  return (
    <SectionFrame id={section.id} ctx={ctx} title={section.title} photo={photo}>
      <ul className={`grid gap-4 ${cardCols(photo)}`}>
        {items.map((item) => (
          <li key={item.id} className="flex gap-4 rounded-2xl border border-line bg-paper p-5 leading-relaxed">
            <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-paper-warm text-xl">
              {item.icon ?? "✦"}
            </span>
            <div>
              {item.question ? <p className="font-semibold">{item.question}</p> : null}
              <RichText text={item.answer} className="text-ink-soft" />
            </div>
          </li>
        ))}
      </ul>
    </SectionFrame>
  );
}

// ------------------------------------------------------------------ location + map

/** Id of the separate map screen that follows a Location section. */
export const mapsScreenId = (sectionId: string) => `${sectionId}-maps`;

/** Whether a Location section has a second screen (the host's own map image). */
export function hasMapsScreen(section: SectionOf<"map">): boolean {
  return Boolean(section.content.mapPhotoId);
}

const PinIcon = ({ size = 22 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
    <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z" />
    <circle cx="12" cy="9.5" r="2.5" />
  </svg>
);

/** Small icon for the venue card's action pills. */
const ArrowOut = () => (
  <svg aria-hidden width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M7 17 17 7M9 7h8v8" />
  </svg>
);

/**
 * One venue as a card: an arch-topped photo, a numbered label (when there is
 * more than one venue), the name and address, then direction and copy pills.
 */
function VenueCard({
  venue,
  number,
  labels,
  photo,
  wide,
}: {
  venue: LocationVenue;
  number?: string;
  labels: GuestLabels;
  photo?: Photo;
  /** A lone venue: photo beside the details on wide screens. */
  wide?: boolean;
}) {
  const links = venue.pin ? directionLinks(venue.pin) : null;
  return (
    <article className={`flex h-full flex-col overflow-hidden rounded-3xl border border-line bg-paper shadow-[0_20px_40px_-30px_rgba(0,0,0,0.35)] ${wide && photo ? "@2xl:flex-row" : ""}`}>
      {photo ? (
        <div className={`p-3 pb-0 ${wide ? "@2xl:w-1/2 @2xl:pb-3" : ""}`}>
          <PhotoImg photo={photo} className={`inv-arch-wide aspect-[4/3] w-full object-cover ${wide ? "@2xl:h-full" : ""}`} />
        </div>
      ) : (
        <div aria-hidden className="inv-band mx-6 mt-6 opacity-40" />
      )}
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        {venue.label || number ? (
          <div className="flex items-center gap-3">
            {number ? (
              <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-accent/60 text-xs font-semibold text-accent tabular-nums">
                {number}
              </span>
            ) : null}
            {venue.label ? <p className="text-xs font-semibold tracking-[0.24em] text-accent uppercase">{venue.label}</p> : null}
          </div>
        ) : null}
        {venue.name ? <h3 className="font-display mt-3 text-2xl leading-snug break-words sm:text-[1.7rem]">{venue.name}</h3> : null}
        {venue.address ? (
          <p className="mt-2 flex items-start gap-2 text-sm leading-relaxed break-words text-ink-soft">
            <span className="mt-0.5 shrink-0 text-accent">
              <PinIcon size={16} />
            </span>
            {venue.address}
          </p>
        ) : null}
        <div className="mt-auto pt-5">
          {links ? (
            <>
              <p className="text-xs text-ink-soft">{labels.getDirections}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {[
                  ["Google Maps", links.google],
                  ["Waze", links.waze],
                  ["OpenStreetMap", links.osm],
                ].map(([name, href]) => (
                  <a key={name} href={href} target="_blank" rel="noopener noreferrer" className={pillSm}>
                    {name}
                    <ArrowOut />
                  </a>
                ))}
              </div>
            </>
          ) : venue.mapUrl ? (
            <a href={venue.mapUrl} target="_blank" rel="noopener noreferrer" className={pillSm}>
              {labels.openMap}
              <ArrowOut />
            </a>
          ) : null}
          {venue.address ? (
            <div className="mt-3">
              <CopyText text={venue.address} labels={labels} buttonClassName={`${pillSm} gap-1.5`} />
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}

const pillSm =
  "inline-flex items-center gap-1 rounded-full border border-ink/15 bg-paper px-3 py-1.5 text-xs font-medium hover:border-accent hover:text-accent";

/**
 * Location: the venues as numbered cards (side by side on wide screens) joined
 * by the drive between them, then an OpenStreetMap map with every pin and the
 * route. The host's own map image, if any, gets a screen of its own.
 */
export function MapSection({ section, ctx }: { section: SectionOf<"map">; ctx: SectionContext }) {
  const { invitation: inv, labels, photos } = ctx;
  const mapPhoto = section.content.mapPhotoId ? photos.get(section.content.mapPhotoId) : undefined;
  const venues = locationVenues(inv, section.content, { main: labels.ceremony, reception: labels.reception });
  const pins: MapPin[] = venues.flatMap((v) => (v.pin ? [{ point: v.pin, label: v.label || v.name }] : []));
  const showMap = pins.length > 0 && (section.content.showMap ?? true);
  if (!mapPhoto && venues.length === 0 && !section.content.note) return null;
  const place = venues.map((v) => v.name || v.address).filter(Boolean).join(" · ") || inv.hostNames;
  const several = venues.length > 1;
  const pair = venues.length === 2 && venues[0].pin && venues[1].pin ? ([venues[0], venues[1]] as const) : null;
  const card = (venue: LocationVenue, i: number) => (
    <VenueCard
      key={venue.id}
      venue={venue}
      number={several ? String(i + 1).padStart(2, "0") : undefined}
      labels={labels}
      photo={sectionPhoto(ctx, venue.photoId)}
      wide={!several}
    />
  );
  return (
    <>
      <SectionFrame id={section.id} ctx={ctx} title={section.title} photo={sectionPhoto(ctx, section.heroPhotoId)}>
        <div className="@container">
          {pair ? (
            <div className="grid gap-2 @2xl:grid-cols-[minmax(0,1fr)_7rem_minmax(0,1fr)] @2xl:gap-0">
              {card(pair[0], 0)}
              <RouteConnector
                from={pair[0].pin!}
                to={pair[1].pin!}
                template={labels.routeChip}
                directionsHref={directionsBetween(pair[0].pin!, pair[1].pin!)}
                directionsLabel={fill(labels.routeDirections, { from: pair[0].label || pair[0].name || "", to: pair[1].label || pair[1].name || "" })}
                shortLabel={labels.directions}
              />
              {card(pair[1], 1)}
            </div>
          ) : (
            <div className={`grid gap-5 ${several ? "@2xl:grid-cols-2" : ""}`}>{venues.map(card)}</div>
          )}

          {section.content.note ? (
            <div className="mt-6 flex items-start gap-3 rounded-2xl bg-paper-warm/70 px-5 py-4">
              <span aria-hidden className="mt-1 text-accent">
                <PinIcon size={18} />
              </span>
              <RichText text={section.content.note} className="leading-relaxed" />
            </div>
          ) : null}

          {showMap ? (
            <div className="mt-6 rounded-3xl border border-line bg-paper p-2 sm:p-3">
              <LazyOsmMap
                pins={pins}
                label={fill(labels.mapOf, { place })}
                route={pins.length >= 2}
                routeLabel={labels.routeChip}
                className="h-[46svh] min-h-72 sm:h-[52svh]"
              />
            </div>
          ) : null}
          {mapPhoto ? (
            <div className="mt-6">
              <a href={`#${mapsScreenId(section.id)}`} className="inv-link">
                {labels.seeMap} ↓
              </a>
            </div>
          ) : null}
        </div>
      </SectionFrame>

      {mapPhoto ? (
        <SectionFrame id={mapsScreenId(section.id)} ctx={ctx} title={labels.mapTitle} eyebrow={section.title}>
          <PhotoImg photo={mapPhoto} className="mx-auto max-h-[62svh] w-full rounded-2xl object-contain" />
        </SectionFrame>
      ) : null}
    </>
  );
}

// ------------------------------------------------------------------ text: free text and photos

export function TextSection({ section, ctx }: { section: SectionOf<"text">; ctx: SectionContext }) {
  const photos = (section.content.photoIds ?? []).map((id) => ctx.photos.get(id)).filter((p): p is Photo => !!p);
  const text = section.content.text?.trim();
  return (
    <SectionFrame id={section.id} ctx={ctx} title={section.title} photo={sectionPhoto(ctx, section.heroPhotoId)}>
      {text ? <RichText text={text} className="max-w-xl text-lg leading-relaxed" /> : null}
      {photos.length > 0 ? (
        <div className={`grid gap-3 ${text ? "mt-8" : ""} ${photos.length === 1 ? "" : "grid-cols-2"} ${photos.length >= 3 ? "sm:grid-cols-3" : ""}`}>
          {photos.map((photo, i) => (
            <PhotoImg
              key={photo.id}
              photo={photo}
              className={`w-full rounded-2xl object-cover ${photos.length === 1 ? "aspect-[4/3]" : "aspect-square"} ${photos.length === 3 && i === 0 ? "col-span-2 sm:col-span-1" : ""}`}
            />
          ))}
        </div>
      ) : null}
    </SectionFrame>
  );
}

// ------------------------------------------------------------------ gift: quote card

export function GiftSection({ section, ctx }: { section: SectionOf<"gift">; ctx: SectionContext }) {
  return (
    <SectionFrame id={section.id} ctx={ctx} title={section.title} photo={sectionPhoto(ctx, section.heroPhotoId)}>
      <figure className="relative rounded-3xl border border-line bg-paper px-8 pt-14 pb-10 sm:px-14">
        <span aria-hidden className="font-display absolute -top-6 left-8 text-8xl leading-none text-accent">
          “
        </span>
        <RichText text={section.content.message} className="text-xl leading-relaxed" />
      </figure>
    </SectionFrame>
  );
}

// ------------------------------------------------------------------ closing: monogram seal

export function ClosingSection({ section, ctx }: { section: SectionOf<"closing">; ctx: SectionContext }) {
  const { signoff, names, message, ornament } = section.content;
  return (
    <SectionFrame id={section.id} ctx={ctx} title={section.title} hideTitle>
      <div className="flex flex-col items-center text-center">
        <MonogramSeal initials={ctx.initials} size="lg" />
        {message ? <RichText text={message} className="mt-10 max-w-lg text-xl leading-relaxed" /> : null}
        {signoff ? <p className="mt-10 text-sm tracking-[0.25em] text-ink-soft uppercase">{signoff}</p> : null}
        {names ? <p className="font-display mt-3 text-4xl leading-tight italic sm:text-5xl">{names}</p> : null}
        {ornament ? <div aria-hidden className="inv-band mt-12 w-56" /> : null}
      </div>
    </SectionFrame>
  );
}
