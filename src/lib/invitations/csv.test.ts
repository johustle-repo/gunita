import { describe, expect, it } from "vitest";
import { csvCell, rsvpsToCsv } from "./csv";

describe("CSV export", () => {
  it("quotes cells and doubles quotes", () => {
    expect(csvCell('Juan "JD" dela Cruz')).toBe('"Juan ""JD"" dela Cruz"');
  });

  it("neutralises spreadsheet formulas typed by guests", () => {
    for (const evil of ["=HYPERLINK(\"x\")", "+1+1", "-2", "@SUM(A1)"]) {
      expect(csvCell(evil).startsWith(`"'`)).toBe(true);
    }
  });

  it("writes a header, UTF-8 BOM and one row per RSVP", () => {
    const csv = rsvpsToCsv([
      { id: 1, guestName: "Niño", attending: true, partySize: 3, companions: ["Ben", "Cruz, Lia"], contact: null, message: "Line 1\nLine 2", onGuestList: true, createdAt: "2027-01-01T00:00:00Z" },
      { id: 2, guestName: "Ana", attending: false, partySize: 0, companions: [], contact: "ana@example.com", message: null, onGuestList: false, createdAt: "2027-01-02T00:00:00Z" },
    ]);
    expect(csv.startsWith("﻿\"Name\"")).toBe(true);
    expect(csv).toContain('"Niño","Yes","3","Ben; Cruz, Lia","","Line 1\nLine 2"');
    expect(csv).toContain('"Ana","No","0","","ana@example.com",""');
  });
});
