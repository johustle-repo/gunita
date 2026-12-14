import { describe, expect, it } from "vitest";
import { draftContentSchema, publishContentSchema } from "./schema";
import { ADDABLE_SECTIONS, newInvitationContent, newSection } from "./template";
import { slidePhotos } from "./slides";

describe("adding sections", () => {
  it("every addable section saves, and a filled-in invitation with them still publishes", () => {
    const content = newInvitationContent("wedding");
    const added = { ...content, sections: [...content.sections, ...ADDABLE_SECTIONS.filter((o) => !o.single).map((o) => newSection(o.type))] };
    expect(draftContentSchema.safeParse(added).success).toBe(true);
    const ready = { ...added, hostNames: "Ana & Ben", eventDate: "2027-01-10", startTime: "10:00" };
    expect(publishContentSchema.safeParse(ready).success).toBe(true);
  });

  it("a text section with photos validates", () => {
    const s = newSection("text", "Our Story");
    expect(s).toMatchObject({ type: "text", title: "Our Story" });
    if (s.type === "text") s.content = { text: "We met in *Baguio*.", photoIds: ["p1", "p2"] };
    expect(draftContentSchema.shape.sections.element.safeParse(s).success).toBe(true);
  });
});

describe("venue photos", () => {
  it("are not used in the cover slideshow", () => {
    const photo = (id: string) => ({ id, url: `/u/${id}.jpg`, alt: "", focalX: 50, focalY: 50 });
    const ids = slidePhotos({ photos: [photo("a"), photo("venue"), photo("rec")], coverPhotoId: "a", sections: [], venuePhotoId: "venue", receptionPhotoId: "rec" }).map((p) => p.id);
    expect(ids).toEqual(["a"]);
  });
});
