import { publishContentSchema, type InvitationContent } from "./schema";

export type Issue = { message: string; tab: "details" | "photos" | "rsvp" | "sections"; sectionId?: string };

const SECTION_NAMES: Record<string, string> = {
  welcome: "Welcome",
  schedule: "Schedule",
  entourage: "Entourage",
  attire: "Attire",
  faq: "Before You Go",
  map: "Location",
  gift: "Gifts",
  closing: "Thank You",
};

const ITEM_NAMES: Record<string, string> = {
  items: "item",
  groups: "group",
  rows: "row",
  colors: "color",
};

/** Converts a validation path (zod array or JSON pointer) into a host-friendly message. */
export function describeIssue(path: (string | number)[] | string, content: InvitationContent, raw?: string): Issue {
  const parts = typeof path === "string" ? path.split("/").filter(Boolean).map((p) => (/^\d+$/.test(p) ? Number(p) : p)) : path;
  const [top, index] = parts;
  const isLink = raw ? /pattern|https/i.test(raw) : false;

  const details: Record<string, string> = {
    hostNames: "Add the host or couple names.",
    celebrationName: "Name your celebration (e.g. “Housewarming”).",
    eventDate: "Set the event date.",
    startTime: "Set the start time.",
    endTime: "Check the end time.",
    timezone: "Choose a valid timezone.",
    mapUrl: "Check the venue's Google Maps link.",
    venueLocation: "Paste the venue's Google Maps link in Details.",
    receptionLocation: "Paste the reception's Google Maps link in Details.",
    receptionMapUrl: "Check the reception's Google Maps link.",
    receptionName: "Check the reception name.",
    receptionAddress: "Check the reception address.",
    venueName: "Check the venue name.",
    venueAddress: "Check the venue address.",
    welcomeMessage: "The welcome message is too long.",
  };
  if (typeof top === "string" && details[top]) return { message: details[top], tab: "details" };
  if (top === "rsvp") return { message: "Check the RSVP settings (deadline date and party size).", tab: "rsvp" };
  if (top === "photos") return { message: "Check your photos.", tab: "photos" };

  if (top === "sections" && typeof index === "number") {
    const section = content.sections[index];
    const name = section?.title?.trim() || SECTION_NAMES[section?.type ?? ""] || `Section ${index + 1}`;
    const rest = parts.slice(2);
    if (rest[0] === "title") return { message: `Give the “${name}” section a title.`, tab: "sections", sectionId: section?.id };
    const listKey = [...rest].reverse().find((p) => typeof p === "string" && ITEM_NAMES[p]) as string | undefined;
    const numbers = rest.filter((p): p is number => typeof p === "number");
    const field = rest[rest.length - 1];
    let where = name;
    if (listKey && numbers.length > 0) where += ` → ${ITEM_NAMES[listKey]} ${numbers[numbers.length - 1] + 1}`;
    const what = isLink
      ? "has a link that must start with https://"
      : typeof field === "string" && ["label", "title", "answer", "name", "message"].includes(field)
        ? `needs a ${field === "answer" ? "text" : field === "label" ? "name" : field}`
        : "has a field to fix";
    return { message: `${where} ${what}.`, tab: "sections", sectionId: section?.id };
  }
  return { message: "Some details need attention.", tab: "details" };
}

/** Everything that blocks publishing, in host-friendly words (deduplicated). */
export function publishIssues(content: InvitationContent): Issue[] {
  const result = publishContentSchema.safeParse(content);
  const issues: Issue[] = [];
  // Rules JSON Schema cannot express; the API checks the same (ContentValidator::rules).
  if (content.eventType === "other" && !content.celebrationName?.trim()) {
    issues.push({ message: "Name your celebration (e.g. “Housewarming”).", tab: "details" });
  }
  // Every venue needs its Google Maps location (the API checks the same).
  if (content.showAddress ?? true) {
    if (!content.venueLocation) issues.push({ message: "Paste the venue's Google Maps link in Details.", tab: "details" });
    const hasReception = [content.receptionName, content.receptionAddress, content.receptionMapUrl].some((v) => v?.trim());
    if (hasReception && !content.receptionLocation) {
      issues.push({ message: "Paste the reception's Google Maps link in Details.", tab: "details" });
    }
    for (const s of content.sections) {
      if (s.type !== "map") continue;
      for (const v of s.content.venues ?? []) {
        if (!v.location) {
          const name = v.label?.trim() || v.name?.trim() || "the extra venue";
          issues.push({ message: `Paste the Google Maps link for ${name} (Location section).`, tab: "sections", sectionId: s.id });
        }
      }
    }
  }
  // Mirrors the API exactly: hidden sections are validated too.
  if (!result.success) {
    for (const issue of result.error.issues) {
      const described = describeIssue(issue.path as (string | number)[], content, issue.message);
      if (!issues.some((i) => i.message === described.message)) issues.push(described);
    }
  }
  return issues;
}
