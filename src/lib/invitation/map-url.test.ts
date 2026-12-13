import { describe, expect, it } from "vitest";
import { pinFromMapUrl } from "./map-url";

describe("pin from a pasted map link", () => {
  it("reads a Google Maps view link (/@lat,lng)", () => {
    expect(
      pinFromMapUrl("https://www.google.com/maps/@16.0264773,120.225461,2167m/data=!3m1!1e3?authuser=0&entry=ttu"),
    ).toEqual({ lat: 16.0264773, lng: 120.225461, zoom: 16 });
  });

  it("prefers the exact place (!3d!4d) over the view centre", () => {
    const url = "https://www.google.com/maps/place/Lingayen/@16.02,120.2,15z/data=!4m6!3m5!1s0x0!8m2!3d16.0219!4d120.2311";
    expect(pinFromMapUrl(url)).toMatchObject({ lat: 16.0219, lng: 120.2311 });
  });

  it("reads query, Waze and OpenStreetMap links", () => {
    expect(pinFromMapUrl("https://www.google.com/maps/search/?api=1&query=14.5995,120.9842")).toMatchObject({ lat: 14.5995, lng: 120.9842 });
    expect(pinFromMapUrl("https://waze.com/ul?ll=14.1150,120.9620&navigate=yes")).toMatchObject({ lat: 14.115, lng: 120.962 });
    expect(pinFromMapUrl("https://www.openstreetmap.org/?mlat=14.11&mlon=120.96#map=16/14.11/120.96")).toMatchObject({ lat: 14.11, lng: 120.96 });
    expect(pinFromMapUrl("https://www.openstreetmap.org/#map=16/14.12/120.97")).toMatchObject({ lat: 14.12, lng: 120.97 });
  });

  it("returns nothing for links without coordinates or with impossible ones", () => {
    expect(pinFromMapUrl("https://maps.app.goo.gl/AbCdEf123")).toBeUndefined();
    expect(pinFromMapUrl("https://www.google.com/maps/search/?api=1&query=Tagaytay+City")).toBeUndefined();
    expect(pinFromMapUrl("https://x.example/@95.0,200.0")).toBeUndefined();
    expect(pinFromMapUrl(undefined)).toBeUndefined();
  });
});
