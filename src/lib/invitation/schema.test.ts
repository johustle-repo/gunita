import { describe, expect, it } from "vitest";
import { demoInvitation } from "./demo";
import { parseEmphasis } from "./emphasis";
import { publicInvitationSchema, safeUrl } from "./schema";

describe("schema", () => {
  it("accepts the demo invitation", () => {
    expect(publicInvitationSchema.safeParse(demoInvitation).success).toBe(true);
  });

  it("only allows http(s) links", () => {
    expect(safeUrl.safeParse("https://maps.google.com/?q=x").success).toBe(true);
    expect(safeUrl.safeParse("javascript:alert(1)").success).toBe(false);
    expect(safeUrl.safeParse("data:text/html,hi").success).toBe(false);
    expect(safeUrl.safeParse("not a url").success).toBe(false);
  });

  it("rejects unknown section types", () => {
    const bad = { ...demoInvitation, sections: [{ id: "x", type: "html", title: "X", content: { html: "<script>" } }] };
    expect(publicInvitationSchema.safeParse(bad).success).toBe(false);
  });
});

describe("emphasis", () => {
  it("splits *phrases* without interpreting HTML", () => {
    expect(parseEmphasis("Salamat *po* <b>x</b>")).toEqual([
      { text: "Salamat ", emphasis: false },
      { text: "po", emphasis: true },
      { text: " <b>x</b>", emphasis: false },
    ]);
  });
});
