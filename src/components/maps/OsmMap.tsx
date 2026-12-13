"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import type { Map as LeafletMap, Marker } from "leaflet";
import type { GeoPoint } from "@/lib/invitation/schema";

const TILE_URL = process.env.NEXT_PUBLIC_MAP_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';
/** Where an empty picker starts (Metro Manila). */
const DEFAULT_CENTER: [number, number] = [14.5995, 120.9842];

const PIN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="34" height="46" viewBox="0 0 34 46" aria-hidden="true">
  <path d="M17 1C8.2 1 1 8 1 16.7 1 28.5 17 45 17 45s16-16.5 16-28.3C33 8 25.8 1 17 1z" fill="var(--accent, #4d6788)" stroke="#fff" stroke-width="2"/>
  <circle cx="17" cy="16.5" r="6" fill="#fff"/></svg>`;

/**
 * OpenStreetMap map with one pin (Leaflet, loaded in the browser only).
 * - View mode (guests): page scrolling is never captured by the map; on touch
 *   screens the map doesn't pan with one finger, so guests can scroll past it.
 * - Edit mode (hosts): drag the pin or click the map to move it.
 */
export default function OsmMap({
  point,
  label,
  editable = false,
  onChange,
  className = "h-72",
}: {
  point?: GeoPoint;
  label: string;
  editable?: boolean;
  onChange?: (point: GeoPoint) => void;
  className?: string;
}) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const onChangeRef = useRef(onChange);
  const leaflet = useRef<typeof import("leaflet") | null>(null);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // Create the map once.
  useEffect(() => {
    let cancelled = false;
    void import("leaflet").then((L) => {
      if (cancelled || !container.current || map.current) return;
      leaflet.current = L;
      const touch = L.Browser.mobile;
      const m = L.map(container.current, {
        center: point ? [point.lat, point.lng] : DEFAULT_CENTER,
        zoom: point ? (point.zoom ?? 16) : 11,
        scrollWheelZoom: editable,
        dragging: editable || !touch,
        zoomControl: true,
        attributionControl: true,
      });
      m.attributionControl.setPrefix(false);
      L.tileLayer(TILE_URL, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(m);
      if (editable) {
        m.on("click", (e) => onChangeRef.current?.({ lat: e.latlng.lat, lng: e.latlng.lng, zoom: m.getZoom() }));
        m.on("zoomend", () => {
          const at = marker.current?.getLatLng();
          if (at) onChangeRef.current?.({ lat: at.lat, lng: at.lng, zoom: m.getZoom() });
        });
      }
      map.current = m;
      placeMarker(point);
    });
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      marker.current = null;
    };
    // The map is created once; later pin changes are applied below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editable]);

  function placeMarker(next?: GeoPoint) {
    const L = leaflet.current;
    const m = map.current;
    if (!L || !m) return;
    if (!next) {
      marker.current?.remove();
      marker.current = null;
      return;
    }
    const at: [number, number] = [next.lat, next.lng];
    if (!marker.current) {
      marker.current = L.marker(at, {
        draggable: editable,
        keyboard: editable,
        title: label,
        alt: label,
        icon: L.divIcon({ html: PIN_SVG, className: "inv-map-pin", iconSize: [34, 46], iconAnchor: [17, 45] }),
      }).addTo(m);
      if (editable) {
        marker.current.on("dragend", () => {
          const ll = marker.current!.getLatLng();
          onChangeRef.current?.({ lat: ll.lat, lng: ll.lng, zoom: m.getZoom() });
        });
      }
    } else {
      marker.current.setLatLng(at);
    }
    if (!m.getBounds().pad(-0.2).contains(at)) m.setView(at, next.zoom ?? m.getZoom());
  }

  // Follow pin changes (search result chosen, pin removed, etc.).
  useEffect(() => {
    placeMarker(point);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [point?.lat, point?.lng]);

  return (
    <div
      ref={container}
      role="region"
      aria-label={label}
      className={`relative z-0 w-full overflow-hidden rounded-xl border border-line bg-paper-warm ${className}`}
    />
  );
}
