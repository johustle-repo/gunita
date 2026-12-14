"use client";

import dynamic from "next/dynamic";
import { useEffect, useId, useRef, useState } from "react";
import type { GeoPoint } from "@/lib/invitation/schema";
import { pinFromMapUrl } from "@/lib/invitation/map-url";
import { isGoogleMapsLink, isShortMapsLink } from "@/lib/invitation/google-maps-link";

const OsmMap = dynamic(() => import("@/components/maps/OsmMap"), {
  ssr: false,
  loading: () => <div className="h-56 rounded-xl border border-line bg-paper-warm" />,
});

export type MapLinkValue = { mapUrl?: string; location?: GeoPoint };

type Status = "idle" | "resolving" | "not-google" | "no-location" | "failed";

const MESSAGES: Record<Exclude<Status, "idle" | "resolving">, string> = {
  "not-google": "Paste a link from Google Maps (it starts with https://maps.app.goo.gl/ or https://www.google.com/maps/).",
  "no-location":
    "This link doesn't include the exact spot. On a computer, open the venue in Google Maps and copy the link from the address bar (it has @ and numbers in it), then paste it here.",
  failed: "Couldn't open this link right now. Try again, or copy the full link from the Google Maps address bar.",
};

/**
 * The venue's location, from one Google Maps link: the map pin, guest
 * directions and the "Open map" button all come from it. Short share links
 * are opened on the server to find their coordinates.
 */
export function GoogleMapsLinkField({
  label = "Google Maps link",
  value,
  onChange,
  required,
  mapLabel,
}: {
  label?: string;
  value: MapLinkValue;
  onChange: (next: MapLinkValue) => void;
  required?: boolean;
  /** Accessible name of the preview map. */
  mapLabel: string;
}) {
  const id = useId();
  const [text, setText] = useState(value.mapUrl ?? "");
  const [status, setStatus] = useState<Status>("idle");
  const latestText = useRef(text);

  // Follow outside changes (e.g. a PDF import fills the link).
  useEffect(() => {
    if ((value.mapUrl ?? "") !== latestText.current.trim()) {
      latestText.current = value.mapUrl ?? "";
      setText(value.mapUrl ?? "");
      setStatus("idle");
    }
  }, [value.mapUrl]);

  async function resolveShort(link: string) {
    setStatus("resolving");
    try {
      const response = await fetch(`/api/map-link?url=${encodeURIComponent(link)}`);
      const data = (await response.json()) as { pin?: GeoPoint; error?: string };
      if (latestText.current.trim() !== link) return; // the host typed something else meanwhile
      if (response.ok && data.pin) {
        onChange({ mapUrl: link, location: data.pin });
        setStatus("idle");
      } else {
        setStatus(data.error === "no-location" ? "no-location" : "failed");
      }
    } catch {
      if (latestText.current.trim() === link) setStatus("failed");
    }
  }

  function handle(raw: string) {
    setText(raw);
    latestText.current = raw;
    const link = raw.trim();
    if (!link) {
      setStatus("idle");
      onChange({ mapUrl: undefined, location: undefined });
      return;
    }
    if (!isGoogleMapsLink(link)) {
      setStatus("not-google");
      return;
    }
    const pin = pinFromMapUrl(link);
    if (pin) {
      setStatus("idle");
      onChange({ mapUrl: link, location: pin });
      return;
    }
    onChange({ mapUrl: link, location: undefined });
    if (isShortMapsLink(link)) void resolveShort(link);
    else setStatus("no-location");
  }

  const location = value.location;
  const error = status === "idle" || status === "resolving" ? null : MESSAGES[status];

  return (
    <div className="space-y-2">
      <div>
        <label htmlFor={id} className="text-sm font-medium">
          {label}
          {required ? <span className="text-ink-soft"> (required)</span> : null}
        </label>
        <p id={`${id}-how`} className="text-xs text-ink-soft">
          In Google Maps, find the venue, tap <strong>Share</strong> → <strong>Copy link</strong>, and paste it here. Guests get the
          map, directions (Google Maps, Waze) and the pin from this link.
        </p>
        <input
          id={id}
          type="url"
          inputMode="url"
          value={text}
          placeholder="https://maps.app.goo.gl/…"
          onChange={(e) => handle(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-how ${id}-status`}
          className="mt-1.5 block w-full rounded-lg border border-line bg-white px-3 py-2 text-[0.95rem] text-ink placeholder:text-ink-soft/50 aria-[invalid=true]:border-red-600"
        />
        <p id={`${id}-status`} role="status" className={`mt-1 text-xs ${error ? "text-red-700" : "text-ink-soft"}`}>
          {status === "resolving"
            ? "Finding the location in your link…"
            : error
              ? error
              : location
                ? "✓ Location found. If the pin is slightly off, drag it to the exact spot."
                : required
                  ? "Needed to publish."
                  : ""}
        </p>
      </div>
      {location ? (
        <OsmMap
          pins={[{ point: location }]}
          label={mapLabel}
          editable
          onChange={(point) => onChange({ mapUrl: value.mapUrl, location: point })}
          className="h-56"
        />
      ) : null}
    </div>
  );
}
