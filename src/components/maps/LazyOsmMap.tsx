"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { MapPin } from "./OsmMap";

const OsmMap = dynamic(() => import("./OsmMap"), { ssr: false });

/** Loads the map code and tiles only when the map is about to scroll into view. */
export function LazyOsmMap(props: { pins: MapPin[]; label: string; className?: string; route?: boolean; routeLabel?: string }) {
  const holder = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = holder.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: "600px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={holder} className={props.className ?? "h-72"}>
      {near ? <OsmMap {...props} className="h-full" /> : <div aria-hidden className="h-full rounded-xl border border-line bg-paper-warm" />}
    </div>
  );
}
