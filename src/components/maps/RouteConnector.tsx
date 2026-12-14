"use client";

import { useEffect, useState } from "react";
import type { GeoPoint } from "@/lib/invitation/schema";
import { formatRoute, type RouteSummary } from "./OsmMap";
import { fetchRoute, straightDistance } from "./route-client";

/**
 * The link between two venue cards: a car marker, the drive time and
 * distance (from the cached route service, same request as the map), and a
 * Google Maps directions link. Vertical between stacked cards; between
 * side-by-side cards it sits in its own narrow column.
 */
export function RouteConnector({
  from,
  to,
  template,
  directionsHref,
  directionsLabel,
  shortLabel,
}: {
  from: GeoPoint;
  to: GeoPoint;
  /** e.g. "{distance} · about {time} by car" */
  template: string;
  directionsHref: string;
  /** Full link name for screen readers, e.g. "Directions from Ceremony to Reception". */
  directionsLabel: string;
  /** Visible link text, e.g. "Directions". */
  shortLabel: string;
}) {
  const [summary, setSummary] = useState<RouteSummary | null>(null);
  const { lat: fromLat, lng: fromLng } = from;
  const { lat: toLat, lng: toLng } = to;
  useEffect(() => {
    let cancelled = false;
    const a = { lat: fromLat, lng: fromLng };
    const b = { lat: toLat, lng: toLng };
    void fetchRoute(a, b).then((data) => {
      if (cancelled) return;
      setSummary(data ? { distance: data.distance, duration: data.duration } : { distance: straightDistance(a, b), duration: 0 });
    });
    return () => {
      cancelled = true;
    };
  }, [fromLat, fromLng, toLat, toLng]);

  // Without a driving route only the straight-line distance is known.
  const [distance, time] = summary ? (summary.duration > 0 ? formatRoute(summary, template).split(" · ") : [formatRoute(summary, "{distance}"), ""]) : [];
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-1 text-center">
      <span aria-hidden className="h-6 border-l-2 border-dotted border-accent/50 @2xl:h-10" />
      <span aria-hidden className="flex h-11 w-11 items-center justify-center rounded-full bg-accent text-accent-ink shadow-sm">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 16V11l2-5h10l2 5v5" />
          <path d="M3 16h18v2H3z" />
          <circle cx="7.5" cy="18.5" r="1.5" />
          <circle cx="16.5" cy="18.5" r="1.5" />
          <path d="M5 11h14" />
        </svg>
      </span>
      <p className="min-h-[2.5rem] text-xs leading-snug text-ink-soft" aria-live="polite">
        {summary ? (
          <>
            <span className="block font-semibold text-ink">{distance}</span>
            {time ? <span className="block">{time}</span> : null}
          </>
        ) : null}
      </p>
      <a href={directionsHref} target="_blank" rel="noopener noreferrer" className="inv-link text-xs" aria-label={directionsLabel}>
        {shortLabel} ↗
      </a>
      <span aria-hidden className="h-6 border-l-2 border-dotted border-accent/50 @2xl:h-10" />
    </div>
  );
}
