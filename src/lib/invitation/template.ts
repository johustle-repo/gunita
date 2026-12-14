import type { EventType, InvitationContent, Section, SectionType } from "./schema";

let counter = 0;
/** Short unique ids for items inside one document. */
export function itemId(prefix = "x"): string {
  counter = (counter + 1) % 1_000_000;
  return `${prefix}${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** Filipino wedding entourage presets; hosts rename, remove or reorder them. */
function weddingEntourage() {
  const group = (title: string, layout: "pairs" | "list", width: "full" | "half", labels: string[] = []) => ({
    id: itemId("g"),
    title,
    layout,
    width,
    rows: labels.length > 0 ? labels.map((label) => ({ id: itemId("r"), label })) : [{ id: itemId("r") }],
  });
  return [
    group("Parents of the Groom", "list", "half"),
    group("Parents of the Bride", "list", "half"),
    group("Principal Sponsors", "pairs", "full"),
    group("Best Man", "list", "half"),
    group("Maid of Honor", "list", "half"),
    group("Secondary Sponsors", "pairs", "full", ["Candle", "Veil", "Cord"]),
    group("Groomsmen", "list", "half"),
    group("Bridesmaids", "list", "half"),
    group("Ring Bearer", "list", "half"),
    group("Flower Girl", "list", "half"),
  ];
}

/** Starting document for a new invitation (a draft; empty fields are fine). */
export function newInvitationContent(eventType: EventType = "wedding"): InvitationContent {
  const isWedding = eventType === "wedding";
  return {
    eventType,
    locale: "en",
    theme: "asul",
    hostNames: "",
    celebrationName: "",
    welcomeMessage: "",
    timezone: "Asia/Manila",
    venueName: "",
    venueAddress: "",
    showAddress: true,
    photos: [],
    slideshow: true,
    rsvp: { enabled: true, partySizeLimit: 2, askContact: false, askMessage: true },
    sections: [
      { id: itemId("s"), type: "welcome", title: "Welcome", isVisible: true, content: {} },
      { id: itemId("s"), type: "schedule", title: "Schedule", isVisible: true, content: { items: [] } },
      {
        id: itemId("s"),
        type: "entourage",
        title: "Entourage",
        isVisible: isWedding,
        content: { groups: isWedding ? weddingEntourage() : [] },
      },
      { id: itemId("s"), type: "attire", title: "Attire", isVisible: true, content: { groups: [] } },
      { id: itemId("s"), type: "faq", title: "Before You Go", isVisible: true, content: { items: [] } },
      { id: itemId("s"), type: "map", title: "Location", isVisible: true, content: { showMap: true } },
      { id: itemId("s"), type: "gift", title: "Gifts", isVisible: false, content: { message: "" } },
      {
        id: itemId("s"),
        type: "closing",
        title: "Thank You",
        isVisible: true,
        content: { signoff: "With love,", ornament: true },
      },
    ],
  };
}

/** Section types a host can add, with their default title. */
export const ADDABLE_SECTIONS: { type: SectionType; title: string; hint: string; single?: boolean }[] = [
  { type: "text", title: "Our Story", hint: "Text and photos, e.g. your story or a message" },
  { type: "schedule", title: "Schedule", hint: "Times and places" },
  { type: "entourage", title: "Entourage", hint: "Names in groups" },
  { type: "attire", title: "Attire", hint: "Dress code, colors and samples" },
  { type: "faq", title: "Before You Go", hint: "Questions and notes" },
  { type: "gift", title: "Gifts", hint: "A note about gifts" },
  { type: "welcome", title: "Welcome", hint: "Date, venue and countdown", single: true },
  { type: "map", title: "Location", hint: "Venues, map and directions", single: true },
  { type: "closing", title: "Thank You", hint: "A closing message", single: true },
];

/** A new, empty section of a type, shown to guests once it has content. */
export function newSection(type: SectionType, title?: string): Section {
  const base = { id: itemId("s"), title: title ?? ADDABLE_SECTIONS.find((s) => s.type === type)?.title ?? "Section", isVisible: true };
  switch (type) {
    case "welcome":
      return { ...base, type, content: {} };
    case "schedule":
      return { ...base, type, content: { items: [] } };
    case "entourage":
      return { ...base, type, content: { groups: [] } };
    case "attire":
      return { ...base, type, content: { groups: [] } };
    case "faq":
      return { ...base, type, content: { items: [] } };
    case "map":
      return { ...base, type, content: { showMap: true } };
    case "text":
      return { ...base, type, content: { text: "" } };
    case "gift":
      return { ...base, type, content: { message: "" } };
    case "closing":
      return { ...base, type, content: { signoff: "With love,", ornament: true } };
  }
}
