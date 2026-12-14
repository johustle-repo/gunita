import { describe, expect, it } from "vitest";
import { layoutRows, pageText } from "./pdf-text";

const item = (str: string, x: number, y: number, width = 60, fontSize = 12) => ({ str, x, y, width, fontSize });

describe("layoutRows", () => {
  it("splits far-apart text into columns, top to bottom", () => {
    const rows = layoutRows([
      item("ARNYLL M. DELOS SANTOS", 40, 500, 150),
      item("Cord", 300, 530),
      item("Candle", 40, 531),
      item("MARBIEN R. CORTES", 300, 501, 120),
      item("", 10, 10),
    ]);
    expect(rows).toEqual([["Candle", "Cord"], ["ARNYLL M. DELOS SANTOS", "MARBIEN R. CORTES"]]);
  });

  it("joins pieces of one sentence with spaces", () => {
    expect(layoutRows([item("01:30", 100, 200, 40), item("in the afternoon", 145, 199, 90)])).toEqual([["01:30 in the afternoon"]]);
  });
});

describe("pageText", () => {
  it("writes runs of two-column rows one column at a time", () => {
    const text = pageText([["Secondary Sponsors"], ["Candle", "Cord"], ["A", "C"], ["B", "D"], ["Veil"], ["E"], ["seats reserved", "in your honor"]]);
    expect(text.split("\n")).toEqual([
      "Secondary Sponsors",
      "[column 1 of 2]", "Candle", "A", "B",
      "[column 2 of 2]", "Cord", "C", "D",
      "[end of columns]",
      "Veil", "E",
      "seats reserved ... in your honor",
    ]);
  });
});
