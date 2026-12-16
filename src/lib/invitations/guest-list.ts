/**
 * Reads the host's guest list from a spreadsheet, CSV file or pasted text.
 * The host checks the result before anything is saved.
 */

/** Most people a guest may bring, not counting the guest (same limit in the API). */
export const MAX_CAN_BRING = 19;
export const MAX_GUESTS = 1000;

export type ParsedGuest = {
  name: string;
  /** People the guest may bring, not counting the guest; null when the list doesn't say. */
  canBring: number | null;
  /** A number cell that could not be used, e.g. "a few". */
  badNumber?: string;
};

const NAME = /^(full|guest'?s?|complete|invited)?\s*names?(\s+of\s+(the\s+)?guests?)?$/i;
const GUEST = /^(guests?|invitees?)$/i;
const FIRST_NAME = /^(first|given)\s*names?$/i;
const LAST_NAME = /^(last|family|sur)\s*names?$/i;
// "Number of persons they can bring" does not count the guest; "Pax" or "Seats" does.
const BRING = /bring|companion|plus|extra|additional|\+\s*1|kasama/i;
const TOTAL = /pax|seat|party|total|persons?|people|(no\.?|number|#)\s*of/i;

/** CSV, semicolon-separated or tab-separated (copied from Excel) text to rows of cells. */
export function parseDelimited(text: string): string[][] {
  const source = text.replace(/^﻿/, "");
  const firstLine = source.split(/\r?\n/, 1)[0];
  const delimiter = source.includes("\t") ? "\t" : firstLine.includes(";") && !firstLine.includes(",") ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (source[i + 1] === '"') cell += source[++i];
      else quoted = false;
    } else if (c === '"' && cell.trim() === "") {
      cell = "";
      quoted = true;
    } else if (c === delimiter || c === "\n") {
      row.push(cell);
      cell = "";
      if (c === "\n") {
        rows.push(row);
        row = [];
      }
    } else if (c !== "\r") {
      cell += c;
    }
  }
  row.push(cell);
  rows.push(row);
  return rows;
}

/** Excel on Windows often saves CSV files in its own encoding instead of UTF-8 (ñ would break). */
export function decodeText(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** "2", "+2", "2 pax" → 2; anything else → null. */
function count(cell: string): number | null {
  const match = cell.match(/^\+?\s*(\d{1,3})(?:\.0+)?\s*(?:pax|persons?|people|guests?|seats?|companions?)?$/i);
  return match ? Number(match[1]) : null;
}

function cleanName(value: string): string {
  return value
    .replace(/\s+/g, " ")
    .replace(/^(\d+[.)]|[-•*])\s+/, "") // "1. Ana" in a numbered list
    .trim()
    .slice(0, 120);
}

function guest(rawName: string, rawNumber: string, includesGuest: boolean): ParsedGuest | null {
  let name = cleanName(rawName);
  let number = rawNumber;
  // "Ana Reyes +2" in one cell
  const inline = number === "" ? name.match(/^(.*\S)\s*\+\s*(\d{1,3})$/) : null;
  if (inline) {
    [, name, number] = inline;
  }
  if (!/[\p{L}\p{N}]/u.test(name)) return null;
  if (number === "") return { name, canBring: null };
  const n = count(number);
  const canBring = n !== null && includesGuest && !inline ? n - 1 : n;
  if (canBring === null || canBring < 0 || canBring > MAX_CAN_BRING) return { name, canBring: null, badNumber: number };
  return { name, canBring };
}

export function parseGuestRows(input: readonly (readonly unknown[])[]): ParsedGuest[] {
  const rows = input
    .map((row) => row.map((cell) => (cell === null || cell === undefined ? "" : String(cell).trim())))
    .filter((row) => row.some((cell) => cell !== ""));

  // Column titles, possibly below a heading such as "Guest list – Ana & Ben".
  const findHeader = (...patterns: RegExp[]) =>
    rows.slice(0, 5).findIndex((row) => row.some((cell) => patterns.some((p) => p.test(cell))));
  const named = findHeader(NAME, FIRST_NAME, LAST_NAME);
  const nameTitle = named >= 0 ? NAME : GUEST;
  const headerIndex = named >= 0 ? named : findHeader(GUEST);
  if (headerIndex >= 0) {
    const header = rows[headerIndex];
    const full = header.findIndex((cell) => nameTitle.test(cell));
    const nameColumns = (
      full >= 0 ? [full] : [header.findIndex((cell) => FIRST_NAME.test(cell)), header.findIndex((cell) => LAST_NAME.test(cell))]
    ).filter((i) => i >= 0);
    const other = (pattern: RegExp) => header.findIndex((cell, i) => !nameColumns.includes(i) && pattern.test(cell));
    const bring = other(BRING);
    const total = other(TOTAL);
    const numberColumn = bring >= 0 ? bring : total;
    return rows
      .slice(headerIndex + 1)
      .map((row) =>
        guest(nameColumns.map((i) => row[i] ?? "").join(" "), numberColumn >= 0 ? (row[numberColumn] ?? "") : "", bring < 0),
      )
      .filter((g) => g !== null);
  }

  // No titles: the text cells are the name ("Dela Cruz, Juan"), and the first
  // number after it is how many they can bring. Numbers before it are row numbers.
  return rows
    .map((row) => {
      const isNumber = (cell: string) => count(cell) !== null;
      const start = row.findIndex((cell) => cell !== "" && !isNumber(cell));
      if (start < 0) return null;
      const rest = row.slice(start);
      const number = rest.find(isNumber) ?? "";
      const name = rest.filter((cell) => !isNumber(cell) && /\p{L}/u.test(cell)).join(" ");
      return guest(name, number, false);
    })
    .filter((g) => g !== null);
}
