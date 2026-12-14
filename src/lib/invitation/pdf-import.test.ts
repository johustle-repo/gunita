import { describe, expect, it } from "vitest";
import { applyPdfImport, pdfExtractionSchema, type PdfExtraction } from "./pdf-import";
import { draftContentSchema } from "./schema";
import { newInvitationContent } from "./template";

function extraction(over: Partial<PdfExtraction> = {}): PdfExtraction {
  return {
    eventType: "wedding",
    hostNames: "Gaudencio Rufo and Mary Joy",
    celebrationName: null,
    welcomeMessage: "With joyful hearts and the blessing of their parents,  request the honor of your presence.",
    eventDate: "2027-01-03",
    startTime: "13:30",
    endTime: null,
    venueName: "St. Peter the Martyr Parish Church",
    venueAddress: "Sual, Pangasinan",
    schedule: [
      { label: "Ceremony", date: "2027-01-03", startTime: "13:30", endTime: null, venueName: "St. Peter the Martyr Parish Church", address: "Sual, Pangasinan", description: null },
      { label: "Reception", date: null, startTime: null, endTime: null, venueName: "Bilay Balai Resorts & Events", address: null, description: null },
    ],
    entourage: [
      { title: "Parents of the Groom", layout: "list", rows: [{ left: "Gerry G. Reyes", label: null, right: null }, { left: "Liza S. Reyes", label: null, right: null }] },
      { title: "Secondary Sponsors", layout: "pairs", rows: [{ left: "Arnyll M. Delos Santos", label: "Candle", right: "Gerli Ryza DS. Reyes" }] },
      { title: "Empty group", layout: "list", rows: [{ left: null, label: null, right: null }] },
    ],
    attire: {
      intro: "Any shade of purple.",
      groups: [{ label: "Guests", dressCode: "Semi-formal", note: null, colors: [{ name: "Lilac", hex: "#D9B8E3" }, { name: "Bad", hex: "purple" }] }],
    },
    faq: [{ question: "Can I attend the ceremony?", answer: "Yes, everyone is welcome." }],
    mapNote: null,
    giftMessage: "A monetary gift would be gratefully received.",
    closing: { signoff: "Love,", names: "Gau & Joy", message: null },
    rsvpDeadline: "2026-12-27",
    checks: ["“Seecondary” was corrected to “Secondary”."],
    ...over,
  };
}

describe("applyPdfImport", () => {
  it("fills an invitation and keeps what the PDF can't know", () => {
    const current = { ...newInvitationContent("wedding"), theme: "ube" as const, photos: [{ id: "p1", url: "/u/p1.jpg", alt: "", focalX: 50, focalY: 50 }] };
    const { content, checks } = applyPdfImport(current, extraction());

    expect(draftContentSchema.safeParse(content).success).toBe(true);
    expect(content.theme).toBe("ube");
    expect(content.photos).toHaveLength(1);
    expect(content.hostNames).toBe("Gaudencio Rufo and Mary Joy");
    expect(content.welcomeMessage).not.toContain("  ");
    expect(content.rsvp.deadline).toBe("2026-12-27");

    const byType = Object.fromEntries(content.sections.map((s) => [s.type, s]));
    expect(content.sections.map((s) => s.id)).toEqual(current.sections.map((s) => s.id));

    const schedule = byType.schedule.type === "schedule" ? byType.schedule.content.items : [];
    expect(schedule[1]).toMatchObject({ label: "Reception", date: "2027-01-03", startTime: "13:30" });
    expect(checks.some((c) => c.includes("Reception"))).toBe(true);

    const groups = byType.entourage.type === "entourage" ? byType.entourage.content.groups : [];
    expect(groups.map((g) => g.title)).toEqual(["Parents of the Groom", "Secondary Sponsors"]);
    expect(groups[0]).toMatchObject({ layout: "list", width: "half" });
    expect(groups[1].rows[0]).toMatchObject({ left: "Arnyll M. Delos Santos", label: "Candle", right: "Gerli Ryza DS. Reyes" });

    const attire = byType.attire.type === "attire" ? byType.attire.content : null;
    expect(attire?.groups[0].colors).toEqual([{ name: "Lilac", hex: "#D9B8E3" }]);

    expect(byType.gift.isVisible).toBe(true);
    expect(byType.closing.type === "closing" && byType.closing.content.names).toBe("Gau & Joy");
  });

  it("ignores badly formatted dates and times instead of failing", () => {
    const current = newInvitationContent("wedding");
    const { content } = applyPdfImport(current, extraction({ eventDate: "January 3", startTime: "1:30 PM", rsvpDeadline: "soon" }));
    expect(content.eventDate).toBeUndefined();
    expect(content.startTime).toBeUndefined();
    expect(content.rsvp.deadline).toBeUndefined();
  });

  it("adds a section the host had removed", () => {
    const current = newInvitationContent("wedding");
    current.sections = current.sections.filter((s) => s.type !== "gift");
    const { content } = applyPdfImport(current, extraction());
    expect(content.sections.some((s) => s.type === "gift" && s.isVisible)).toBe(true);
  });

  it("has a schema usable for structured outputs", () => {
    expect(() => pdfExtractionSchema.toJSONSchema?.()).not.toThrow();
  });
});
