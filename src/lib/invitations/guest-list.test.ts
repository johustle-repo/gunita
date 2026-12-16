import { describe, expect, it } from "vitest";
import { decodeText, parseDelimited, parseGuestRows } from "./guest-list";

const parse = (text: string) => parseGuestRows(parseDelimited(text));

describe("guest list reading", () => {
  it("reads a CSV with titles, below a heading", () => {
    expect(parse('Guests of Ana & Ben,,\r\nNo.,Name,Can bring\r\n1,"Dela Cruz, Juan",2\r\n2,Niña Reyes,0\r\n,,\r\n')).toEqual([
      { name: "Dela Cruz, Juan", canBring: 2 },
      { name: "Niña Reyes", canBring: 0 },
    ]);
  });

  it("understands 'number of persons they can bring' and totals that include the guest", () => {
    expect(parse("Guest name\tNumber of persons they can bring\nAna\t3")).toEqual([{ name: "Ana", canBring: 3 }]);
    expect(parse("Name,Pax\nAna,3\nBen,1")).toEqual([
      { name: "Ana", canBring: 2 },
      { name: "Ben", canBring: 0 },
    ]);
  });

  it("accepts 'Guests' as the name title, or as a heading above the titles", () => {
    expect(parse("Guests,Can bring\nAna,1")).toEqual([{ name: "Ana", canBring: 1 }]);
    expect(parse("Guests,\nName,Can bring\nAna,1")).toEqual([{ name: "Ana", canBring: 1 }]);
  });

  it("joins first and last name columns", () => {
    expect(parse("Last name;First name;Plus\nReyes;Ana;1")).toEqual([{ name: "Ana Reyes", canBring: 1 }]);
  });

  it("reads plain lists without titles", () => {
    expect(parse("Ana Reyes\n2. Ben Cruz, 2\nDela Cruz, Juan, 1\nCarla Lim +3\n\n4, Dan Uy, 2 pax")).toEqual([
      { name: "Ana Reyes", canBring: null },
      { name: "Ben Cruz", canBring: 2 },
      { name: "Dela Cruz Juan", canBring: 1 },
      { name: "Carla Lim", canBring: 3 },
      { name: "Dan Uy", canBring: 2 },
    ]);
  });

  it("accepts spreadsheet cells (numbers and empty cells)", () => {
    expect(parseGuestRows([["Name", "Companions"], ["Ana", 2], ["Ben", null], [null, null]])).toEqual([
      { name: "Ana", canBring: 2 },
      { name: "Ben", canBring: null },
    ]);
  });

  it("points out numbers it cannot use", () => {
    expect(parse("Name,Can bring\nAna,a few\nBen,50")).toEqual([
      { name: "Ana", canBring: null, badNumber: "a few" },
      { name: "Ben", canBring: null, badNumber: "50" },
    ]);
  });

  it("keeps ñ in CSV files saved by Excel on Windows", () => {
    expect(decodeText(new Uint8Array([0x4e, 0x69, 0xf1, 0x6f]).buffer)).toBe("Niño");
    expect(decodeText(new TextEncoder().encode("Niño").buffer as ArrayBuffer)).toBe("Niño");
  });
});
