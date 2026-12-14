import { describe, expect, it } from "vitest";
import { isAllowedRedirectHost, isGoogleMapsLink, isShortMapsLink } from "./google-maps-link";

describe("Google Maps links", () => {
  it("accepts full and short Google Maps links", () => {
    expect(isGoogleMapsLink("https://www.google.com/maps/place/Bilay+Balai/@16.0632483,120.1068058,1083m")).toBe(true);
    expect(isGoogleMapsLink("https://maps.google.com/?q=16.06,120.10")).toBe(true);
    expect(isGoogleMapsLink("https://www.google.com.ph/maps/place/Sual")).toBe(true);
    expect(isGoogleMapsLink("https://maps.app.goo.gl/AbCdEf123")).toBe(true);
    expect(isShortMapsLink("https://maps.app.goo.gl/AbCdEf123")).toBe(true);
    expect(isShortMapsLink("https://goo.gl/maps/AbC")).toBe(true);
  });

  it("rejects other links", () => {
    expect(isGoogleMapsLink("https://waze.com/ul?ll=16,120")).toBe(false);
    expect(isGoogleMapsLink("https://www.google.com/search?q=venue")).toBe(false);
    expect(isGoogleMapsLink("https://google.com.evil.example/maps")).toBe(false);
    expect(isShortMapsLink("https://goo.gl/other")).toBe(false);
    expect(isGoogleMapsLink("not a link")).toBe(false);
  });

  it("only follows redirects through Google hosts", () => {
    expect(isAllowedRedirectHost("www.google.com")).toBe(true);
    expect(isAllowedRedirectHost("consent.google.com")).toBe(true);
    expect(isAllowedRedirectHost("169.254.169.254")).toBe(false);
    expect(isAllowedRedirectHost("example.com")).toBe(false);
  });
});
