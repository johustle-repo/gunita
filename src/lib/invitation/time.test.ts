import { describe, expect, it } from "vitest";
import { countdown, eventEnd, eventInstant, formatLongDate, formatTime, rsvpDeadlineMs } from "./time";

describe("event time", () => {
  it("interprets local time in the event timezone, not the machine's", () => {
    const start = eventInstant("2027-03-13", "15:00", "Asia/Manila");
    expect(start.toUTC().toISO()).toBe("2027-03-13T07:00:00.000Z");
  });

  it("formats in the event timezone regardless of process TZ", () => {
    expect(formatTime("2027-03-13", "15:00", "Asia/Manila", "en")).toMatch(/3:00\s?PM/i);
    expect(formatLongDate("2027-03-13", "Asia/Manila", "en")).toBe("Saturday, March 13, 2027");
  });

  it("rolls an end time past midnight to the next day", () => {
    const end = eventEnd("2027-03-13", "20:00", "01:00", "Asia/Manila");
    expect(end.toISODate()).toBe("2027-03-14");
  });

  it("closes RSVP at the end of the deadline day in the event timezone", () => {
    expect(new Date(rsvpDeadlineMs("2027-02-20", "Asia/Manila")).toISOString()).toBe("2027-02-20T15:59:59.999Z");
  });
});

describe("countdown", () => {
  const start = Date.UTC(2027, 2, 13, 7);
  const end = Date.UTC(2027, 2, 13, 13);

  it("counts down before the event", () => {
    expect(countdown(start, end, start - (2 * 86400 + 3 * 3600 + 4 * 60 + 5) * 1000)).toEqual({
      kind: "upcoming",
      days: 2,
      hours: 3,
      minutes: 4,
      seconds: 5,
    });
  });

  it("never goes negative: ongoing then ended", () => {
    expect(countdown(start, end, start + 1000)).toEqual({ kind: "ongoing" });
    expect(countdown(start, end, end)).toEqual({ kind: "ended" });
    expect(countdown(start, end, end + 400 * 86400 * 1000)).toEqual({ kind: "ended" });
  });
});
