import { z } from "zod";

/**
 * Structured invitation content. Nothing is stored or rendered as raw HTML.
 *
 * The same rules are enforced in two places: here (editor + public page) and
 * in the PHP API, which validates against JSON Schema files exported from
 * these definitions (`npm run schema:export`). Keep every rule expressible as
 * JSON Schema: use regex patterns, not custom refinements.
 *
 * Two modes:
 * - "draft":   shapes and limits only; text may be empty, date/time optional.
 * - "publish": everything a guest needs must be filled in.
 */

const MAX_SHORT = 120;
const MAX_TEXT = 2000;

/** Only http(s) links; blocks javascript:, data:, etc. */
export const URL_PATTERN = /^https?:\/\/[^\s<>"'`]+$/i;
/** Photo URLs are set by the server: an http(s) URL or a site-relative path. */
const PHOTO_URL_PATTERN = /^(https?:\/\/|\/)[^\s<>"'`]*$/i;

export const safeUrl = z.string().max(2048).regex(URL_PATTERN, "Dapat magsimula ang link sa https://");
const optionalUrl = z.union([safeUrl, z.literal("")]).optional();

export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format: YYYY-MM-DD");
export const localTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Format: HH:mm");
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const itemId = z.string().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/);
/** A short emoji or symbol used as an icon (not an image). */
const icon = z.string().max(16).optional();
/** A map pin (WGS84, as used by OpenStreetMap). */
export const geoPointSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  zoom: z.number().int().min(3).max(19).default(16),
});
export type GeoPoint = z.infer<typeof geoPointSchema>;

const timezone = z.string().min(1).max(64).regex(/^[A-Za-z_]+(\/[A-Za-z0-9_+-]+)*$/);

export const EVENT_TYPES = [
  "wedding",
  "engagement",
  "debut",
  "birthday",
  "christening",
  "babyShower",
  "graduation",
  "anniversary",
  "reunion",
  "other",
] as const;
export type EventType = (typeof EVENT_TYPES)[number];
/** Keep in sync with THEME_INFO in themes.ts (a unit test checks). */
export const THEMES = ["gunita", "asul", "sampaguita", "rosas", "ube", "dagat", "mangga", "tisa", "pilak", "gabi", "kape"] as const;
/** Guest-facing labels. English is the default; Filipino is available per invitation. */
export const LOCALES = ["en", "fil"] as const;

export type ThemeName = (typeof THEMES)[number];
export type GuestLocale = (typeof LOCALES)[number];
export type SchemaMode = "draft" | "publish";

function build(mode: SchemaMode) {
  const strict = mode === "publish";
  const short = z.string().max(MAX_SHORT);
  const long = z.string().max(MAX_TEXT);
  /** Required text: non-empty when publishing, may be empty in a draft. */
  const reqShort = strict ? short.min(1) : short;
  const reqLong = strict ? long.min(1) : long;

  const scheduleItem = z.object({
    id: itemId,
    icon,
    label: reqShort,
    date: isoDate,
    startTime: localTime,
    endTime: localTime.optional(),
    description: long.optional(),
    venueName: short.optional(),
    address: short.optional(),
    directionsUrl: optionalUrl,
    lodgingUrl: optionalUrl,
  });

  const entourageRow = z.object({
    id: itemId,
    left: short.optional(),
    label: short.optional(),
    right: short.optional(),
  });

  const entourageGroup = z.object({
    id: itemId,
    title: reqShort,
    /** pairs: left · label · right on one line. list: one name per line. */
    layout: z.enum(["pairs", "list"]),
    /** half-width groups sit side by side on wide screens. */
    width: z.enum(["full", "half"]).default("full"),
    rows: z.array(entourageRow).max(80),
  });

  const attireGroup = z.object({
    id: itemId,
    label: reqShort,
    dressCode: short.optional(),
    note: long.optional(),
    colors: z.array(z.object({ name: reqShort, hex: hexColor })).max(12),
    /** Older single reference image; new samples go in photoIds. */
    photoId: itemId.optional(),
    /** Dress samples shown in the group's card. */
    photoIds: z.array(itemId).max(6).optional(),
  });

  const faqItem = z.object({
    id: itemId,
    icon,
    question: short.optional(),
    answer: reqLong,
  });

  /** Another venue on the Location section, e.g. the reception. */
  const extraVenue = z.object({
    id: itemId,
    /** e.g. "Reception". */
    label: short.optional(),
    name: short.optional(),
    address: short.optional(),
    location: geoPointSchema.optional(),
    mapUrl: optionalUrl,
  });

  const base = {
    id: itemId,
    /** Menu + heading label. */
    title: reqShort,
    isVisible: z.boolean().default(true),
    /** Photo shown in the hero panel while this section is on screen. */
    heroPhotoId: itemId.optional(),
  };

  const section = z.discriminatedUnion("type", [
    z.object({ ...base, type: z.literal("welcome"), content: z.object({}).default({}) }),
    z.object({ ...base, type: z.literal("schedule"), content: z.object({ items: z.array(scheduleItem).max(20) }) }),
    z.object({ ...base, type: z.literal("entourage"), content: z.object({ groups: z.array(entourageGroup).max(30) }) }),
    z.object({
      ...base,
      type: z.literal("attire"),
      content: z.object({ intro: long.optional(), groups: z.array(attireGroup).max(8) }),
    }),
    z.object({ ...base, type: z.literal("faq"), content: z.object({ items: z.array(faqItem).max(30) }) }),
    z.object({
      ...base,
      type: z.literal("map"),
      content: z.object({
        note: long.optional(),
        mapPhotoId: itemId.optional(),
        directionsUrl: optionalUrl,
        /** Show the OpenStreetMap map of the venue pins. */
        showMap: z.boolean().default(true),
        /** Label for the main venue (from Details) when there are more, e.g. "Ceremony". */
        mainLabel: short.optional(),
        /** More venues, e.g. the reception. */
        venues: z.array(extraVenue).max(4).optional(),
      }),
    }),
    // Free text with photos (e.g. "Our Story"); an empty one is simply not shown.
    z.object({
      ...base,
      type: z.literal("text"),
      content: z.object({ text: long.optional(), photoIds: z.array(itemId).max(6).optional() }),
    }),
    // A gift note may be empty in a draft; an empty one is simply not shown.
    z.object({ ...base, type: z.literal("gift"), content: z.object({ message: long }) }),
    z.object({
      ...base,
      type: z.literal("closing"),
      content: z.object({
        signoff: short.optional(),
        names: short.optional(),
        message: long.optional(),
        ornament: z.boolean().default(true),
      }),
    }),
  ]);

  const photo = z.object({
    id: itemId,
    url: z.string().min(1).max(2048).regex(PHOTO_URL_PATTERN),
    alt: short,
    /** Focal point, 0–100, used as CSS object-position. */
    focalX: z.number().min(0).max(100).default(50),
    focalY: z.number().min(0).max(100).default(50),
  });

  const rsvp = z.object({
    enabled: z.boolean(),
    deadline: isoDate.optional(),
    partySizeLimit: z.number().int().min(1).max(20).default(2),
    /** Only guests on the host's list can RSVP, each up to their own limit (partySizeLimit is then unused). */
    guestListOnly: z.boolean().optional(),
    askContact: z.boolean().default(false),
    askMessage: z.boolean().default(true),
  });

  /** Everything the host edits. Stored as one JSON document per invitation. */
  const content = z.object({
    eventType: z.enum(EVENT_TYPES),
    locale: z.enum(LOCALES).default("en"),
    theme: z.enum(THEMES).default("asul"),
    hostNames: reqShort,
    /**
     * Shown above the names (e.g. "Lola Nena's 80th Birthday"). Optional for
     * the listed types, which have a default line; required for "other"
     * (checked in checklist.ts and the API, as JSON Schema cannot express it).
     */
    celebrationName: short.optional(),
    welcomeMessage: long.optional(),
    timezone: timezone.default("Asia/Manila"),
    // Required when publishing; see publishContentSchema below.
    eventDate: isoDate.optional(),
    startTime: localTime.optional(),
    endTime: localTime.optional(),
    venueName: short.optional(),
    venueAddress: short.optional(),
    /** Venue pin for the OpenStreetMap map and direction links. */
    venueLocation: geoPointSchema.optional(),
    /** Shown above the venue when there is a reception venue too, e.g. "Ceremony". */
    venueLabel: short.optional(),
    /** The reception, when it is at another place (all optional). */
    receptionLabel: short.optional(),
    receptionName: short.optional(),
    receptionAddress: short.optional(),
    receptionLocation: geoPointSchema.optional(),
    receptionMapUrl: optionalUrl,
    /** Photos shown on the venue and reception cards (Location section). */
    venuePhotoId: itemId.optional(),
    receptionPhotoId: itemId.optional(),
    /**
     * The full address, map pin and map link are only shown to guests when the
     * host turns this on (the API strips them otherwise).
     */
    showAddress: z.boolean().default(true),
    mapUrl: optionalUrl,
    coverPhotoId: itemId.optional(),
    photos: z.array(photo).max(20).default([]),
    /** Rotate the cover through the host's photos automatically. */
    slideshow: z.boolean().default(true),
    rsvp,
    sections: z.array(section).max(20),
  });

  return { content, section, photo, scheduleItem, entourageGroup, attireGroup, faqItem, extraVenue };
}

const draft = build("draft");
const publish = build("publish");

export const draftContentSchema = draft.content;
export const publishContentSchema = publish.content.extend({ eventDate: isoDate, startTime: localTime });
export const sectionSchema = publish.section;

/**
 * What a guest receives. The API builds it from published content: it adds the
 * publicId and drops venueAddress when showAddress is off. No owner ids,
 * internal ids, emails or RSVP data.
 */
export const publicInvitationSchema = publishContentSchema
  .omit({ showAddress: true })
  .extend({ publicId: z.string().min(1).max(64) });

export type InvitationContent = z.infer<typeof draftContentSchema>;
export type PublicInvitation = z.infer<typeof publicInvitationSchema>;
export type Section = z.infer<typeof sectionSchema>;
export type SectionType = Section["type"];
export type SectionOf<T extends SectionType> = Extract<Section, { type: T }>;
export type ScheduleItem = z.infer<typeof publish.scheduleItem>;
export type EntourageGroup = z.infer<typeof publish.entourageGroup>;
export type AttireGroup = z.infer<typeof publish.attireGroup>;
export type FaqItem = z.infer<typeof publish.faqItem>;
export type ExtraVenue = z.infer<typeof publish.extraVenue>;
export type Photo = z.infer<typeof publish.photo>;

/** Dress samples of an attire group, the older single image first. */
export function attirePhotoIds(group: Pick<AttireGroup, "photoId" | "photoIds">): string[] {
  return [...new Set([group.photoId, ...(group.photoIds ?? [])].filter((id): id is string => !!id))];
}
