import { describe, expect, it } from "vitest";
import { demoInvitation } from "./demo";
import { slidePhotos } from "./slides";

describe("cover slideshow photos", () => {
  it("starts with the cover, follows section order, and skips the map image", () => {
    const ids = slidePhotos(demoInvitation).map((p) => p.id);
    expect(ids[0]).toBe("dusk");
    expect(ids).toEqual(["dusk", "bamboo", "capiz", "sampaguita"]);
    expect(ids).not.toContain("map");
  });

  it("includes a reference image when the host also uses it as a section photo", () => {
    const sections = demoInvitation.sections.map((s) => (s.type === "gift" ? { ...s, heroPhotoId: "map" } : s));
    expect(slidePhotos({ ...demoInvitation, sections }).map((p) => p.id)).toContain("map");
  });

  it("ignores hidden sections and unknown photo ids", () => {
    const sections = demoInvitation.sections.map((s) => ({ ...s, isVisible: s.type === "welcome", heroPhotoId: s.type === "welcome" ? "missing" : s.heroPhotoId }));
    const ids = slidePhotos({ ...demoInvitation, sections }).map((p) => p.id);
    expect(ids).not.toContain("missing");
    expect(ids[0]).toBe("dusk");
  });
});
