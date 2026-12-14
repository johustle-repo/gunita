"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import type { GeoPoint } from "@/lib/invitation/schema";
import { pinFromMapUrl } from "@/lib/invitation/map-url";

const OsmMap = dynamic(() => import("@/components/maps/OsmMap"), {
  ssr: false,
  loading: () => <div className="h-64 rounded-xl border border-line bg-paper-warm" />,
});

type Result = { label: string; lat: number; lng: number };

/**
 * Venue pin for the OpenStreetMap map: search by name/address (sent only when
 * the host presses Search, per Nominatim's policy), then drag the pin or click
 * the map to fine-tune it.
 */
export function LocationPicker({
  value,
  mapUrl,
  suggestion,
  onChange,
  id = "map-search",
  title = "Map location",
}: {
  value: GeoPoint | undefined;
  /** The host's map link; its coordinates can become the pin. */
  mapUrl?: string;
  /** Prefills the search box (venue name + address). */
  suggestion: string;
  onChange: (point: GeoPoint | undefined) => void;
  /** Id of the search box (unique per picker on the page). */
  id?: string;
  title?: string;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Result[] | null>(null);
  const [status, setStatus] = useState<{ kind: "idle" | "searching" | "error"; message?: string }>({ kind: "idle" });

  async function search() {
    const q = (query || suggestion).trim();
    if (q.length < 3) {
      setStatus({ kind: "error", message: "Type the venue name or address first." });
      return;
    }
    setQuery(q);
    setStatus({ kind: "searching" });
    try {
      const response = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
      const data = (await response.json()) as { results?: Result[]; error?: string };
      if (!response.ok) throw new Error(data.error ?? "Search failed.");
      setResults(data.results ?? []);
      setStatus({ kind: "idle" });
    } catch (error) {
      setStatus({ kind: "error", message: error instanceof Error ? error.message : "Search failed." });
    }
  }

  const fromLink = pinFromMapUrl(mapUrl);
  const linkDiffers = fromLink && (!value || Math.abs(fromLink.lat - value.lat) > 1e-4 || Math.abs(fromLink.lng - value.lng) > 1e-4);

  return (
    <div className="space-y-3">
      {linkDiffers ? (
        <div className="flex flex-wrap items-center gap-3 rounded-lg bg-paper-warm px-3 py-2 text-sm">
          <span>{value ? "Your map link points to a different spot." : "Your map link has a location."}</span>
          <button
            type="button"
            onClick={() => onChange(fromLink)}
            className="rounded-full bg-ink px-3 py-1 text-xs font-medium text-paper hover:opacity-90"
          >
            Use the location from your map link
          </button>
        </div>
      ) : mapUrl && !fromLink && !value ? (
        <p className="rounded-lg bg-paper-warm px-3 py-2 text-xs text-ink-soft">
          Your map link doesn&apos;t include coordinates (short share links don&apos;t). Search for the venue below or click
          the map to place the pin.
        </p>
      ) : null}
      <div>
        <label htmlFor={id} className="text-sm font-medium">
          {title}
        </label>
        <p className="text-xs text-ink-soft">Shown on an up-to-date OpenStreetMap map with Google Maps, Waze and OpenStreetMap direction buttons.</p>
        <form
          className="mt-1.5 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void search();
          }}
        >
          <input
            id={id}
            value={query}
            placeholder={suggestion || "Venue name or address"}
            onChange={(e) => setQuery(e.target.value)}
            className="min-w-0 flex-1 rounded-lg border border-line bg-white px-3 py-2 text-[0.95rem]"
          />
          <button
            type="submit"
            disabled={status.kind === "searching"}
            className="rounded-full bg-ink px-4 py-2 text-sm font-medium text-paper hover:opacity-90 disabled:opacity-60"
          >
            {status.kind === "searching" ? "Searching…" : "Search"}
          </button>
        </form>
        {status.kind === "error" ? (
          <p role="alert" className="mt-1 text-xs text-red-700">
            {status.message}
          </p>
        ) : null}
      </div>

      {results ? (
        results.length === 0 ? (
          <p className="text-sm text-ink-soft">No places found. Try a shorter search (e.g. just the venue and city), or click the map to drop the pin.</p>
        ) : (
          <ul className="space-y-1" aria-label="Search results">
            {results.map((r) => (
              <li key={`${r.lat},${r.lng}`}>
                <button
                  type="button"
                  onClick={() => {
                    onChange({ lat: r.lat, lng: r.lng, zoom: 16 });
                    setResults(null);
                  }}
                  className="w-full rounded-lg border border-line bg-white px-3 py-2 text-left text-sm hover:border-ink"
                >
                  {r.label}
                </button>
              </li>
            ))}
          </ul>
        )
      ) : null}

      <OsmMap pins={value ? [{ point: value }] : []} label={`${title} picker`} editable onChange={onChange} className="h-64" />
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-soft">
        <span>
          {value ? `Pin: ${value.lat.toFixed(5)}, ${value.lng.toFixed(5)} — drag it or click the map to adjust.` : "No pin yet — search above or click the map to place it."}
        </span>
        {value ? (
          <button type="button" onClick={() => onChange(undefined)} className="text-red-700 hover:underline">
            Remove pin
          </button>
        ) : null}
      </div>
      <p className="text-[0.7rem] text-ink-soft">Search by OpenStreetMap Nominatim · Map data © OpenStreetMap contributors</p>
    </div>
  );
}
