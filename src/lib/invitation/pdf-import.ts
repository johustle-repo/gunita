import { z } from "zod";
import { EVENT_TYPES, draftContentSchema, type InvitationContent, type Section, type SectionType } from "./schema";
import { itemId, newInvitationContent } from "./template";

/**
 * "Fill from PDF": an AI model (Groq) reads a host's designed invitation (e.g. a Canva
 * PDF) and returns the details below. Kept deliberately simple (no length or
 * pattern rules) so it works as a structured-output schema; applyPdfImport
 * checks formats and limits before anything reaches the invitation.
 */
const text = z.string().nullable();

export const pdfExtractionSchema = z.object({
  eventType: z.enum(EVENT_TYPES),
  hostNames: z.string().describe("Names of the couple or celebrant(s), e.g. 'Gaudencio Rufo and Mary Joy'"),
  celebrationName: text.describe("Short line shown above the names, e.g. 'The Wedding of'. Null if none."),
  welcomeMessage: text.describe("The invitation wording, one or two sentences, without the names list of parents."),
  eventDate: text.describe("Main event date as YYYY-MM-DD"),
  startTime: text.describe("Main event start as 24-hour HH:mm"),
  endTime: text.describe("24-hour HH:mm, only if printed"),
  venueName: text.describe("Main venue name"),
  venueAddress: text.describe("Main venue address"),
  schedule: z
    .array(
      z.object({
        label: z.string().describe("e.g. Ceremony, Reception"),
        date: text.describe("YYYY-MM-DD"),
        startTime: text.describe("24-hour HH:mm, null if not printed"),
        endTime: text,
        venueName: text,
        address: text,
        description: text,
      }),
    )
    .describe("Each part of the day that has its own venue or time"),
  entourage: z
    .array(
      z.object({
        title: z.string().describe("e.g. Parents of the Groom, Principal Sponsors, Best Man, Groomsmen, Flower Girls"),
        layout: z.enum(["pairs", "list"]).describe("pairs: two names side by side per line (e.g. sponsors, candle/veil/cord); list: one name per line"),
        rows: z.array(
          z.object({
            left: text.describe("Name (list layout: the only name)"),
            label: text.describe("Pairs only: role between the names, e.g. Candle, Veil, Cord"),
            right: text.describe("Pairs only: second name"),
          }),
        ),
      }),
    )
    .describe("Every entourage group in printed order; empty if there is none"),
  attire: z.object({
    intro: text.describe("General dress code request"),
    groups: z.array(
      z.object({
        label: z.string().describe("Who it applies to, e.g. Guests, Principal Sponsors"),
        dressCode: text.describe("e.g. Semi-formal"),
        note: text,
        colors: z.array(z.object({ name: z.string(), hex: z.string().describe("#RRGGBB") })),
      }),
    ),
  }),
  faq: z
    .array(z.object({ question: z.string(), answer: z.string() }))
    .describe("Practical notes for guests written as short questions and answers (seats, ceremony, contact person, directions)"),
  mapNote: text.describe("Directions or map notes"),
  giftMessage: text.describe("Gift note, word for word"),
  closing: z.object({ signoff: text.describe("e.g. 'Love,'"), names: text.describe("e.g. 'Gau & Joy'"), message: text }),
  rsvpDeadline: text.describe("YYYY-MM-DD"),
  checks: z
    .array(z.string())
    .describe("Short notes for the host about anything missing, unclear or inconsistent in the PDF that they should check"),
});

export type PdfExtraction = z.infer<typeof pdfExtractionSchema>;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const HEX = /^#[0-9a-fA-F]{6}$/;

const SHORT = 120;
const LONG = 2000;

function clean(value: string | null | undefined, max: number): string | undefined {
  const v = (value ?? "").replace(/\s+/g, " ").trim();
  return v ? v.slice(0, max) : undefined;
}
const short = (v: string | null | undefined) => clean(v, SHORT);
const long = (v: string | null | undefined) => clean(v, LONG);
const date = (v: string | null | undefined) => (v && DATE.test(v.trim()) ? v.trim() : undefined);
const time = (v: string | null | undefined) => (v && TIME.test(v.trim()) ? v.trim() : undefined);

/**
 * Puts what was read from the PDF into an invitation. Keeps what the PDF
 * can't know (photos, theme, language, map pin, RSVP options, section order
 * and ids); text the PDF provides replaces what was there. Returns the new
 * content plus notes for the host.
 */
export function applyPdfImport(current: InvitationContent, x: PdfExtraction): { content: InvitationContent; checks: string[] } {
  const checks = x.checks.map((c) => clean(c, 300)).filter((c): c is string => !!c).slice(0, 12);
  const next: InvitationContent = structuredClone(current);

  next.eventType = x.eventType;
  next.hostNames = short(x.hostNames) ?? next.hostNames;
  next.celebrationName = short(x.celebrationName) ?? next.celebrationName;
  next.welcomeMessage = long(x.welcomeMessage) ?? next.welcomeMessage;
  next.eventDate = date(x.eventDate) ?? next.eventDate;
  next.startTime = time(x.startTime) ?? next.startTime;
  next.endTime = time(x.endTime) ?? next.endTime;
  next.venueName = short(x.venueName) ?? next.venueName;
  next.venueAddress = short(x.venueAddress) ?? next.venueAddress;
  const deadline = date(x.rsvpDeadline);
  if (deadline) next.rsvp = { ...next.rsvp, deadline };

  // Sections: fill the host's existing section of each type, or add one from the template.
  const template = newInvitationContent(x.eventType).sections;
  const section = <T extends SectionType>(type: T): Extract<Section, { type: T }> => {
    let s = next.sections.find((q) => q.type === type);
    if (!s) {
      s = structuredClone(template.find((q) => q.type === type)!);
      next.sections.push(s);
    }
    return s as Extract<Section, { type: T }>;
  };

  const schedule = x.schedule
    .map((item) => {
      const label = short(item.label);
      if (!label) return null;
      let startTime = time(item.startTime);
      if (!startTime) {
        startTime = next.startTime ?? "12:00";
        checks.push(`The PDF doesn't give a time for “${label}”. Check it in Sections → Schedule.`);
      }
      return {
        id: itemId("i"),
        label,
        date: date(item.date) ?? next.eventDate ?? new Date().toISOString().slice(0, 10),
        startTime,
        endTime: time(item.endTime),
        venueName: short(item.venueName),
        address: short(item.address),
        description: long(item.description),
      };
    })
    .filter((i) => i !== null)
    .slice(0, 20);
  if (schedule.length > 0) section("schedule").content = { items: schedule };

  // A part of the day at another venue (e.g. the reception) also goes on the Location section.
  const same = (a?: string, b?: string) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();
  const elsewhere = schedule
    .filter((i) => (i.venueName || i.address) && !same(i.venueName, next.venueName) && !same(i.address, next.venueAddress))
    .filter((i, n, all) => all.findIndex((j) => same(j.venueName ?? j.address, i.venueName ?? i.address)) === n)
    .slice(0, 1);
  const reception = elsewhere[0];
  if (reception && !next.receptionName && !next.receptionAddress) {
    next.receptionLabel = reception.label;
    next.receptionName = reception.venueName;
    next.receptionAddress = reception.address;
    next.venueLabel ??= schedule.find((i) => same(i.venueName, next.venueName) || same(i.address, next.venueAddress))?.label;
    checks.push(`Paste the Google Maps link for “${reception.label}” in Details.`);
  }

  const groups = x.entourage
    .map((g) => {
      const title = short(g.title);
      const rows = g.rows
        .map((r) => ({ id: itemId("r"), left: short(r.left), label: g.layout === "pairs" ? short(r.label) : undefined, right: g.layout === "pairs" ? short(r.right) : undefined }))
        .filter((r) => r.left || r.label || r.right)
        .slice(0, 80);
      if (!title || rows.length === 0) return null;
      return { id: itemId("g"), title, layout: g.layout, width: g.layout === "pairs" ? ("full" as const) : ("half" as const), rows };
    })
    .filter((g) => g !== null)
    .slice(0, 30);
  if (groups.length > 0) {
    const s = section("entourage");
    s.content = { groups };
    s.isVisible = true;
  }

  const attireGroups = x.attire.groups
    .map((g) => {
      const label = short(g.label);
      if (!label) return null;
      const colors = g.colors
        .map((c) => ({ name: short(c.name) ?? "", hex: c.hex.trim() }))
        .filter((c) => c.name && HEX.test(c.hex))
        .slice(0, 12);
      return { id: itemId("a"), label, dressCode: short(g.dressCode), note: long(g.note), colors };
    })
    .filter((g) => g !== null)
    .slice(0, 8);
  const attireIntro = long(x.attire.intro);
  if (attireIntro || attireGroups.length > 0) {
    const s = section("attire");
    s.content = { ...s.content, intro: attireIntro ?? s.content.intro, groups: attireGroups.length > 0 ? attireGroups : s.content.groups };
  }

  const faq = x.faq
    .map((f) => ({ id: itemId("f"), question: short(f.question), answer: long(f.answer) ?? "" }))
    .filter((f) => f.answer)
    .slice(0, 30);
  if (faq.length > 0) section("faq").content = { items: faq };

  const mapNote = long(x.mapNote);
  if (mapNote) {
    const s = section("map");
    s.content = { ...s.content, note: mapNote };
  }

  const gift = long(x.giftMessage);
  if (gift) {
    const s = section("gift");
    s.content = { message: gift };
    s.isVisible = true;
  }

  const signoff = short(x.closing.signoff);
  const names = short(x.closing.names);
  const message = long(x.closing.message);
  if (signoff || names || message) {
    const s = section("closing");
    s.content = { ...s.content, signoff: signoff ?? s.content.signoff, names: names ?? s.content.names, message: message ?? s.content.message };
  }

  // Never hand the editor something it can't save.
  const parsed = draftContentSchema.safeParse(next);
  if (!parsed.success) throw new Error("The PDF details didn't fit the invitation format.");
  return { content: parsed.data, checks };
}
