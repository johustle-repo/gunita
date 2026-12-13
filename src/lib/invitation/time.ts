import { DateTime } from "luxon";
import type { GuestLocale } from "./schema";

/**
 * Event times are stored as the host typed them (local date + local time) plus
 * an IANA timezone. All formatting happens in that timezone so a guest abroad
 * sees the same wall-clock time the host entered.
 */

export function eventInstant(date: string, time: string, zone: string): DateTime {
  const dt = DateTime.fromISO(`${date}T${time}`, { zone });
  if (!dt.isValid) throw new Error(`Invalid event time: ${date} ${time} ${zone}`);
  return dt;
}

/** End is on the same date; an end earlier than the start rolls to the next day. */
export function eventEnd(date: string, start: string, end: string | undefined, zone: string): DateTime {
  const startDt = eventInstant(date, start, zone);
  if (!end) return startDt.plus({ hours: 4 });
  let endDt = eventInstant(date, end, zone);
  if (endDt <= startDt) endDt = endDt.plus({ days: 1 });
  return endDt;
}

const intlLocale: Record<GuestLocale, string> = { fil: "fil-PH", en: "en-PH" };

export function formatLongDate(date: string, zone: string, locale: GuestLocale): string {
  return DateTime.fromISO(date, { zone })
    .setLocale(intlLocale[locale])
    .toLocaleString({ weekday: "long", month: "long", day: "numeric", year: "numeric" });
}

export function formatShortDate(date: string, zone: string, locale: GuestLocale): string {
  return DateTime.fromISO(date, { zone })
    .setLocale(intlLocale[locale])
    .toLocaleString({ month: "long", day: "numeric", year: "numeric" });
}

export function formatTime(date: string, time: string, zone: string, locale: GuestLocale): string {
  return eventInstant(date, time, zone)
    .setLocale(intlLocale[locale])
    .toLocaleString({ hour: "numeric", minute: "2-digit" });
}

/** Human abbreviation for the timezone at the event date, e.g. "PST" / "GMT+8". */
export function zoneLabel(date: string, time: string, zone: string): string {
  return eventInstant(date, time, zone).toFormat("ZZZZ");
}

export type CountdownState =
  | { kind: "upcoming"; days: number; hours: number; minutes: number; seconds: number }
  | { kind: "ongoing" }
  | { kind: "ended" };

/** Never returns negative numbers: after the start it reports ongoing/ended. */
export function countdown(startMs: number, endMs: number, nowMs: number): CountdownState {
  if (nowMs >= endMs) return { kind: "ended" };
  if (nowMs >= startMs) return { kind: "ongoing" };
  let rest = Math.floor((startMs - nowMs) / 1000);
  const days = Math.floor(rest / 86400);
  rest -= days * 86400;
  const hours = Math.floor(rest / 3600);
  rest -= hours * 3600;
  const minutes = Math.floor(rest / 60);
  const seconds = rest - minutes * 60;
  return { kind: "upcoming", days, hours, minutes, seconds };
}

/** RSVP closes at the end of the deadline day in the event's timezone. */
export function rsvpDeadlineMs(deadline: string, zone: string): number {
  return DateTime.fromISO(deadline, { zone }).endOf("day").toMillis();
}

/** Pieces for the "save the date" calendar card, in the event timezone. */
export function dateParts(date: string, zone: string, locale: GuestLocale) {
  const dt = DateTime.fromISO(date, { zone }).setLocale(intlLocale[locale]);
  return {
    month: dt.toLocaleString({ month: "long" }),
    day: dt.toFormat("d"),
    weekday: dt.toLocaleString({ weekday: "long" }),
    year: dt.toFormat("yyyy"),
  };
}
