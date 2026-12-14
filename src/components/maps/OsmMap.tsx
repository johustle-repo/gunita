"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import type { Map as MapLibreMap, Marker, StyleSpecification } from "maplibre-gl";
import type { GeoPoint } from "@/lib/invitation/schema";

/**
 * Map style: OpenFreeMap's vector map of current OpenStreetMap data (free, no
 * key, refreshed weekly). NEXT_PUBLIC_MAP_STYLE_URL can point at another
 * MapLibre style; NEXT_PUBLIC_MAP_TILE_URL (an older {z}/{x}/{y} raster
 * template) still works.
 */
const STYLE_URL = process.env.NEXT_PUBLIC_MAP_STYLE_URL || "https://tiles.openfreemap.org/styles/liberty";
const RASTER_URL = process.env.NEXT_PUBLIC_MAP_TILE_URL;
const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';

function mapStyle(): string | StyleSpecification {
  if (!RASTER_URL) return STYLE_URL;
  return {
    version: 8,
    sources: { osm: { type: "raster", tiles: [RASTER_URL], tileSize: 256, maxzoom: 19, attribution: OSM_ATTRIBUTION } },
    layers: [{ id: "osm", type: "raster", source: "osm" }],
  };
}

/** Where an empty picker starts (Metro Manila). */
const DEFAULT_CENTER: [number, number] = [120.9842, 14.5995];

/*
 * Saved zoom levels follow the OpenStreetMap website (256px tiles, used in the
 * OSM direction link); MapLibre's 512px tiles show the same area one level lower.
 */
const toMapZoom = (zoom: number) => zoom - 1;
const toSavedZoom = (zoom: number) => Math.min(19, Math.max(3, Math.round(zoom + 1)));

const PIN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="34" height="46" viewBox="0 0 34 46" aria-hidden="true">
  <path d="M17 1C8.2 1 1 8 1 16.7 1 28.5 17 45 17 45s16-16.5 16-28.3C33 8 25.8 1 17 1z" fill="var(--accent, #4d6788)" stroke="#fff" stroke-width="2"/>
  <circle cx="17" cy="16.5" r="6" fill="#fff"/></svg>`;

export type MapPin = { point: GeoPoint; label?: string };
export type RouteSummary = { distance: number; duration: number };

type RouteData = RouteSummary & { coordinates: [number, number][] };

const ROUTE_SOURCE = "venue-route";

/** Draws the route (or, without one, a dashed straight line) between the first two pins. */
function drawRoute(m: MapLibreMap, coordinates: [number, number][], color: string, dashed: boolean) {
  const data = { type: "Feature" as const, properties: {}, geometry: { type: "LineString" as const, coordinates } };
  const existing = m.getSource(ROUTE_SOURCE) as { setData?: (d: typeof data) => void } | undefined;
  if (existing?.setData) {
    existing.setData(data);
  } else {
    m.addSource(ROUTE_SOURCE, { type: "geojson", data });
    m.addLayer({
      id: `${ROUTE_SOURCE}-casing`,
      type: "line",
      source: ROUTE_SOURCE,
      layout: { "line-join": "round", "line-cap": "round" },
      paint: { "line-color": "#ffffff", "line-width": 9, "line-opacity": 0.9 },
    });
    m.addLayer({
      id: ROUTE_SOURCE,
      type: "line",
      source: ROUTE_SOURCE,
      layout: { "line-join": "round", "line-cap": "round" },
      paint: { "line-color": color, "line-width": 5 },
    });
  }
  m.setPaintProperty(ROUTE_SOURCE, "line-dasharray", dashed ? [1.5, 1.5] : [1, 0]);
}

/** Fills "{distance}" and "{time}" in the route chip's text. */
export function formatRoute(r: RouteSummary, template = "{distance} · about {time} by car"): string {
  const km = r.distance >= 1000 ? `${(r.distance / 1000).toFixed(r.distance >= 10000 ? 0 : 1)} km` : `${Math.max(50, Math.round(r.distance / 50) * 50)} m`;
  const minutes = Math.max(1, Math.round(r.duration / 60));
  const time = minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes} min`;
  return template.replace("{distance}", km).replace("{time}", time);
}

function pinElement(pin: MapPin, showLabel: boolean, title: string): HTMLElement {
  const el = document.createElement("div");
  el.className = "inv-map-pin";
  el.innerHTML = PIN_SVG;
  el.title = title;
  if (showLabel && pin.label) {
    const tag = document.createElement("span");
    tag.className = "inv-map-pin-label";
    tag.textContent = pin.label;
    el.appendChild(tag);
  }
  return el;
}

/**
 * OpenStreetMap map with one or more pins (MapLibre vector map, loaded in the
 * browser only).
 * - View mode (guests): pinch/drag with two fingers on phones and Ctrl/⌘ +
 *   scroll on computers, so the page still scrolls past the map; the
 *   full-screen button opens it for free one-finger panning. Several pins are
 *   all fitted into view.
 * - Edit mode (hosts): drag the pin or click the map to move it.
 */
export default function OsmMap({
  pins,
  label,
  editable = false,
  onChange,
  className = "h-72",
  route = false,
  routeLabel,
}: {
  pins: MapPin[];
  label: string;
  editable?: boolean;
  onChange?: (point: GeoPoint) => void;
  className?: string;
  /** Draw the driving route between the first two pins. */
  route?: boolean;
  /** Route chip text with {distance} and {time}, e.g. "{distance} · about {time} by car". */
  routeLabel?: string;
}) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const markers = useRef<Marker[]>([]);
  const lib = useRef<typeof import("maplibre-gl") | null>(null);
  const onChangeRef = useRef(onChange);
  const pinsRef = useRef(pins);
  const [failed, setFailed] = useState(false);
  const [summary, setSummary] = useState<RouteSummary | null>(null);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const pinsKey = pins.map((p) => `${p.point.lat},${p.point.lng},${p.point.zoom ?? ""},${p.label ?? ""}`).join("|");

  // Create the map once.
  useEffect(() => {
    let cancelled = false;
    void import("maplibre-gl").then((ml) => {
      if (cancelled || !container.current || map.current) return;
      lib.current = ml;
      // The worker is copied into public/ at build time (scripts/copy-map-worker.mjs).
      if (!ml.getWorkerUrl().startsWith("/maplibre/")) ml.setWorkerUrl(`/maplibre/maplibre-gl-worker.mjs?v=${ml.getVersion()}`);
      const first = pinsRef.current[0]?.point;
      let m: MapLibreMap;
      try {
        m = new ml.Map({
          container: container.current,
          style: mapStyle(),
          center: first ? [first.lng, first.lat] : DEFAULT_CENTER,
          zoom: first ? toMapZoom(first.zoom ?? 16) : 10,
          maxZoom: 19,
          cooperativeGestures: !editable,
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
          attributionControl: { compact: true },
        });
      } catch {
        setFailed(true); // e.g. WebGL turned off
        return;
      }
      m.touchZoomRotate.disableRotation();
      m.keyboard.disableRotation();
      m.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");
      if (!editable) m.addControl(new ml.FullscreenControl(), "top-right");
      if (editable) {
        m.on("click", (e) => onChangeRef.current?.({ lat: e.lngLat.lat, lng: e.lngLat.lng, zoom: toSavedZoom(m.getZoom()) }));
        m.on("zoomend", () => {
          const at = markers.current[0]?.getLngLat();
          if (at) onChangeRef.current?.({ lat: at.lat, lng: at.lng, zoom: toSavedZoom(m.getZoom()) });
        });
      }
      map.current = m;
      placeMarkers(pinsRef.current, true);
    });
    return () => {
      cancelled = true;
      markers.current.forEach((mk) => mk.remove());
      markers.current = [];
      map.current?.remove();
      map.current = null;
    };
    // The map is created once; later pin changes are applied below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editable]);

  function placeMarkers(next: MapPin[], first = false) {
    const ml = lib.current;
    const m = map.current;
    if (!ml || !m) return;
    markers.current.forEach((mk) => mk.remove());
    markers.current = [];
    const shown = editable ? next.slice(0, 1) : next;
    const many = shown.length > 1;
    for (const pin of shown) {
      const marker = new ml.Marker({
        element: pinElement(pin, many, pin.label || label),
        anchor: "bottom",
        draggable: editable,
      })
        .setLngLat([pin.point.lng, pin.point.lat])
        .addTo(m);
      if (editable) {
        marker.on("dragend", () => {
          const ll = marker.getLngLat();
          onChangeRef.current?.({ lat: ll.lat, lng: ll.lng, zoom: toSavedZoom(m.getZoom()) });
        });
      }
      markers.current.push(marker);
    }
    if (shown.length === 0) return;
    if (many) {
      const bounds = new ml.LngLatBounds();
      shown.forEach((p) => bounds.extend([p.point.lng, p.point.lat]));
      m.fitBounds(bounds, { padding: { top: 100, bottom: 50, left: 70, right: 80 }, maxZoom: toMapZoom(16), animate: !first });
      return;
    }
    const p = shown[0].point;
    const inView = m.getBounds().contains([p.lng, p.lat]);
    // Hosts fine-tuning the pin keep their zoom; anything else re-centres.
    if (!editable || !inView || first) {
      m.jumpTo({ center: [p.lng, p.lat], zoom: editable && !first ? m.getZoom() : toMapZoom(p.zoom ?? 16) });
    }
  }

  // Follow pin changes (search result chosen, pin removed, etc.).
  useEffect(() => {
    pinsRef.current = pins;
    placeMarkers(pins);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinsKey]);

  // Route between the first two pins (ceremony → reception).
  const routeKey = route && pins.length >= 2 ? `${pins[0].point.lat},${pins[0].point.lng};${pins[1].point.lat},${pins[1].point.lng}` : "";
  useEffect(() => {
    if (!routeKey) return;
    const [a, b] = pinsRef.current;
    let cancelled = false;
    const straight: [number, number][] = [
      [a.point.lng, a.point.lat],
      [b.point.lng, b.point.lat],
    ];
    const whenReady = (fn: (m: MapLibreMap) => void) => {
      const tryDraw = () => {
        const m = map.current;
        if (cancelled) return;
        if (!m) return void setTimeout(tryDraw, 200);
        if (m.isStyleLoaded()) fn(m);
        else m.once("load", () => !cancelled && fn(m));
      };
      tryDraw();
    };
    const color = () => getComputedStyle(container.current ?? document.body).getPropertyValue("--accent").trim() || "#4d6788";
    fetch(`/api/route?from=${a.point.lat},${a.point.lng}&to=${b.point.lat},${b.point.lng}`)
      .then((r) => (r.ok ? (r.json() as Promise<RouteData>) : Promise.reject(new Error(String(r.status)))))
      .then((data) => {
        if (cancelled) return;
        setSummary({ distance: data.distance, duration: data.duration });
        whenReady((m) => drawRoute(m, data.coordinates, color(), false));
      })
      .catch(() => {
        if (cancelled) return;
        setSummary(null);
        whenReady((m) => drawRoute(m, straight, color(), true));
      });
    return () => {
      cancelled = true;
    };
  }, [routeKey]);

  if (failed) {
    return (
      <div
        role="note"
        className={`flex w-full items-center justify-center rounded-xl border border-line bg-paper-warm p-6 text-center text-sm text-ink-soft ${className}`}
      >
        This browser can&apos;t show the map. Use the direction buttons instead.
      </div>
    );
  }

  return (
    <div className={`relative w-full ${className}`}>
      <div
        ref={container}
        role="region"
        aria-label={label}
        className="inv-map relative z-0 h-full w-full overflow-hidden rounded-xl border border-line bg-paper-warm"
      />
      {summary ? (
        <p className="pointer-events-none absolute top-3 left-3 z-10 max-w-[70%] rounded-full bg-paper/95 px-3 py-1.5 text-xs font-medium text-ink shadow">
          {formatRoute(summary, routeLabel)}
        </p>
      ) : null}
    </div>
  );
}
