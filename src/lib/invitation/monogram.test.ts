import { describe, expect, it } from "vitest";
import { monogram } from "./monogram";

describe("monogram", () => {
  it("uses the first letter of each person for couples", () => {
    expect(monogram("Miguel & Isabela")).toBe("M&I");
    expect(monogram("Lia and Paolo")).toBe("L&P");
    expect(monogram("Ana at Ben")).toBe("A&B");
  });
  it("uses first and last initials for one person", () => {
    expect(monogram("Jonathan Quiles")).toBe("JQ");
    expect(monogram("Maria Clara de la Cruz")).toBe("MC");
    expect(monogram("Ana")).toBe("A");
  });
  it("handles accents and empty names", () => {
    expect(monogram("Ñino Ébano")).toBe("ÑÉ");
    expect(monogram("")).toBe("");
  });
});
