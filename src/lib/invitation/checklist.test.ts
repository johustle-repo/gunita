import { describe, expect, it } from "vitest";
import { describeIssue, publishIssues } from "./checklist";
import { demoInvitation } from "./demo";
import { toPreview } from "./preview";
import { publicInvitationSchema } from "./schema";
import { newInvitationContent } from "./template";

describe("publish checklist", () => {
  it("lists what a new invitation is missing", () => {
    const messages = publishIssues(newInvitationContent()).map((i) => i.message);
    expect(messages).toContain("Add the host or couple names.");
    expect(messages).toContain("Set the event date.");
    expect(messages).toContain("Set the start time.");
  });

  it("is empty for a complete invitation", () => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { publicId, ...content } = demoInvitation;
    expect(publishIssues({ ...content, showAddress: true })).toEqual([]);
  });

  it("requires a celebration name only for 'other'", () => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { publicId, ...demo } = demoInvitation;
    const base = { ...demo, showAddress: true };
    expect(publishIssues({ ...base, eventType: "other" }).map((i) => i.message)).toContain("Name your celebration (e.g. “Housewarming”).");
    expect(publishIssues({ ...base, eventType: "other", celebrationName: "Housewarming" })).toEqual([]);
    expect(publishIssues({ ...base, eventType: "birthday" })).toEqual([]);
  });

  it("points section problems at the right section and item", () => {
    const content = newInvitationContent();
    const schedule = content.sections.findIndex((s) => s.type === "schedule");
    const issue = describeIssue(`/sections/${schedule}/content/items/1/label`, content);
    expect(issue).toMatchObject({ tab: "sections", sectionId: content.sections[schedule].id });
    expect(issue.message).toBe("Schedule → item 2 needs a name.");
  });
});

describe("preview", () => {
  it("always produces a renderable guest invitation, even from an empty draft", () => {
    const preview = toPreview(newInvitationContent(), "draftid", "2027-01-01");
    expect(publicInvitationSchema.safeParse(preview).success).toBe(true);
    expect(preview.hostNames).toBe("Your names here");
  });

  it("hides the address when the host turned it off", () => {
    const preview = toPreview({ ...newInvitationContent(), venueAddress: "12 Secret St", showAddress: false }, "x", "2027-01-01");
    expect(preview.venueAddress).toBeUndefined();
  });
});
