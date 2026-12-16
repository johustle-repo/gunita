import type { Rsvp } from "./types";

/**
 * CSV cell: quoted, quotes doubled, and cells starting with = + - @ (or tab/CR)
 * prefixed with ' so spreadsheet apps don't run guest-typed text as a formula.
 */
export function csvCell(value: string | number | boolean | null | undefined): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function rsvpsToCsv(rsvps: Rsvp[]): string {
  const header = ["Name", "Attending", "Party size", "Companions", "Contact", "Message", "Received (UTC)"];
  const rows = rsvps.map((r) => [
    r.guestName,
    r.attending ? "Yes" : "No",
    r.attending ? r.partySize : 0,
    r.companions.join("; "),
    r.contact,
    r.message,
    r.createdAt,
  ]);
  // BOM so Excel opens UTF-8 names (ñ, é) correctly.
  return "﻿" + [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
