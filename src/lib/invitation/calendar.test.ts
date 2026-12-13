import { describe, expect, it } from "vitest";
import { buildIcs, googleCalendarUrl } from "./calendar";

const event = {
  uid: "abc-sch-1",
  title: "Seremonya, Kasal; Miguel & Isabela",
  date: "2027-03-13",
  startTime: "15:00",
  endTime: "16:30",
  timezone: "Asia/Manila",
  location: "Hardin ng Liwanag, Tagaytay",
};

describe("ics", () => {
  const ics = buildIcs(event, Date.UTC(2026, 0, 1));

  it("uses correct UTC times for the event timezone", () => {
    expect(ics).toContain("DTSTART:20270313T070000Z");
    expect(ics).toContain("DTEND:20270313T083000Z");
  });

  it("escapes text and uses CRLF line endings", () => {
    expect(ics).toContain(String.raw`SUMMARY:Seremonya\, Kasal\; Miguel & Isabela`);
    expect(ics.split("\r\n")[0]).toBe("BEGIN:VCALENDAR");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });

  it("builds a Google Calendar link with the same range", () => {
    const url = new URL(googleCalendarUrl(event));
    expect(url.searchParams.get("dates")).toBe("20270313T070000Z/20270313T083000Z");
    expect(url.searchParams.get("ctz")).toBe("Asia/Manila");
  });
});
