import type { EventType, GuestLocale } from "./schema";

/** Names of each celebration type, for hosts (dashboard, editor). */
export const EVENT_TYPE_NAMES: Record<EventType, string> = {
  wedding: "Wedding",
  engagement: "Engagement",
  debut: "Debut",
  birthday: "Birthday",
  christening: "Christening",
  babyShower: "Baby Shower",
  graduation: "Graduation",
  anniversary: "Anniversary",
  reunion: "Reunion",
  other: "Other (name your celebration)",
};

/** Default line shown to guests above the host names, per language. */
const GUEST_LINES: Record<GuestLocale, Record<Exclude<EventType, "other">, string>> = {
  en: {
    wedding: "The Wedding of",
    engagement: "The Engagement of",
    debut: "The Debut of",
    birthday: "The Birthday of",
    christening: "The Christening of",
    babyShower: "A Baby Shower for",
    graduation: "The Graduation of",
    anniversary: "The Anniversary of",
    reunion: "The Reunion of",
  },
  fil: {
    wedding: "Ang Kasal nina",
    engagement: "Ang Engagement nina",
    debut: "Ang Debut ni",
    birthday: "Ang Kaarawan ni",
    christening: "Ang Binyag ni",
    babyShower: "Baby Shower para kay",
    graduation: "Ang Pagtatapos ni",
    anniversary: "Ang Anibersaryo nina",
    reunion: "Ang Reunion ng",
  },
};

export function defaultCelebrationLine(eventType: EventType, locale: GuestLocale): string {
  return eventType === "other" ? "" : GUEST_LINES[locale][eventType];
}

/** What guests see above the names: the host's own name for it, else the default line. */
export function celebrationLine(inv: { eventType: EventType; celebrationName?: string; locale?: GuestLocale }): string {
  return inv.celebrationName?.trim() || defaultCelebrationLine(inv.eventType, inv.locale ?? "en");
}

/** Short label for titles and link previews, e.g. "Birthday" or the custom name. */
export function celebrationLabel(inv: { eventType: EventType; celebrationName?: string }): string {
  return inv.celebrationName?.trim() || (inv.eventType === "other" ? "Celebration" : EVENT_TYPE_NAMES[inv.eventType]);
}

export const EVENT_TYPE_OPTIONS = (Object.keys(EVENT_TYPE_NAMES) as EventType[]).map((value) => ({
  value,
  label: EVENT_TYPE_NAMES[value],
}));

/** A friendly symbol per celebration type (dashboard and pickers). */
export const EVENT_TYPE_ICONS: Record<EventType, string> = {
  wedding: "💍",
  engagement: "💐",
  debut: "👑",
  birthday: "🎂",
  christening: "🕊️",
  babyShower: "🍼",
  graduation: "🎓",
  anniversary: "🥂",
  reunion: "🏡",
  other: "✨",
};
