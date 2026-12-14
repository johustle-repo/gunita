import { describe, expect, it } from "vitest";
import { directionLinks, locationVenues } from "./maps";
import { toPreview } from "./preview";
import { newInvitationContent } from "./template";

describe("map links", () => {
  it("builds Google Maps, Waze and OpenStreetMap links from the pin", () => {
    const links = directionLinks({ lat: 14.115, lng: 120.962, zoom: 15 });
    expect(links.google).toBe("https://www.google.com/maps/dir/?api=1&destination=14.115000,120.962000");
    expect(links.waze).toBe("https://waze.com/ul?ll=14.115000,120.962000&navigate=yes");
    expect(links.osm).toBe("https://www.openstreetmap.org/?mlat=14.115000&mlon=120.962000#map=15/14.115000/120.962000");
  });

  it("preview hides the pin when the address is private", () => {
    const content = { ...newInvitationContent(), venueLocation: { lat: 1, lng: 2, zoom: 16 }, showAddress: false };
    expect(toPreview(content, "x", "2027-01-01").venueLocation).toBeUndefined();
    expect(toPreview({ ...content, showAddress: true }, "x", "2027-01-01").venueLocation).toEqual({ lat: 1, lng: 2, zoom: 16 });
  });
});

describe("location venues", () => {
  const inv = { venueName: "St. Peter Parish", venueAddress: "Sual, Pangasinan", venueLocation: { lat: 16.06, lng: 120.09, zoom: 16 } };

  it("lists the main venue, labelled only when there are more", () => {
    expect(locationVenues(inv, { mainLabel: "Ceremony" })).toEqual([
      expect.objectContaining({ id: "main", label: undefined, name: "St. Peter Parish" }),
    ]);
  });

  it("adds the reception after the main venue and skips empty ones", () => {
    const venues = locationVenues(inv, {
      mainLabel: "Ceremony",
      venues: [
        { id: "v1", label: "Reception", name: "Villa Hall", address: "Alaminos", location: { lat: 16.15, lng: 119.98, zoom: 16 } },
        { id: "v2", label: "Empty" },
      ],
    });
    expect(venues.map((v) => [v.label, v.name, Boolean(v.pin)])).toEqual([
      ["Ceremony", "St. Peter Parish", true],
      ["Reception", "Villa Hall", true],
    ]);
  });
});

