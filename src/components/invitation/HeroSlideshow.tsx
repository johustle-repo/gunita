"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { Photo } from "@/lib/invitation/schema";

const INTERVAL_MS = 6000;

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/**
 * Cover photos that crossfade on their own every few seconds, with a slow
 * zoom. When the guest scrolls to a section that has its own photo, the show
 * jumps to that photo and continues from there.
 *
 * - A pause button is always available while it runs (moving content longer
 *   than 5 seconds must be pausable).
 * - Off for "reduce motion", and it waits while the tab is hidden.
 * - Only the current and next photo are downloaded, to save mobile data.
 */
export function HeroSlideshow({
  photos,
  activePhotoId,
  enabled,
  labels,
  controlsClassName = "top-4 right-4 sm:top-5 sm:right-5",
}: {
  photos: Photo[];
  /** Photo of the section on screen, if it has one. */
  activePhotoId?: string;
  enabled: boolean;
  labels: { pause: string; play: string };
  /** Where the pause button sits inside the frame. */
  controlsClassName?: string;
}) {
  const count = photos.length;
  const [index, setIndex] = useState(0);
  const [previous, setPrevious] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [rendered, setRendered] = useState<string[]>(() => photos.slice(0, 2).map((p) => p.id));
  const [lastActive, setLastActive] = useState(activePhotoId);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
  const running = enabled && count > 1 && !paused && !reducedMotion;

  const show = (next: number) => {
    if (next === index) return;
    setPrevious(index);
    setIndex(next);
  };

  // Scrolling to a section with its own photo jumps the show to it.
  if (activePhotoId !== lastActive) {
    setLastActive(activePhotoId);
    const target = photos.findIndex((p) => p.id === activePhotoId);
    if (target >= 0) show(target);
  }

  // Download the current and the next photo only.
  const current = photos[Math.min(index, count - 1)];
  const upcoming = photos[(index + 1) % Math.max(count, 1)];
  const needed = [current?.id, running || enabled ? upcoming?.id : undefined].filter((id): id is string => !!id);
  if (needed.some((id) => !rendered.includes(id))) setRendered([...new Set([...rendered, ...needed])]);

  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(function advance() {
      if (document.hidden) return; // resumes on the next visibility change
      setPrevious(index);
      setIndex((index + 1) % count);
    }, INTERVAL_MS);
    const onVisible = () => {
      if (!document.hidden) {
        setPrevious(index);
        setIndex((index + 1) % count);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [running, index, count]);

  if (count === 0) {
    return (
      <div
        aria-hidden
        className="absolute inset-0 bg-[radial-gradient(120%_90%_at_30%_20%,color-mix(in_oklab,var(--accent)_70%,white)_0%,var(--accent)_45%,#151a24_100%)]"
      />
    );
  }

  return (
    <>
      {photos.map((photo, i) => {
        if (!rendered.includes(photo.id)) return null;
        const shown = i === index;
        // The outgoing photo keeps its zoom while it fades, so it doesn't jump.
        const zooming = enabled && count > 1 && (shown || i === previous);
        return (
          <div
            key={photo.id}
            aria-hidden={!shown}
            className="absolute inset-0 overflow-hidden transition-opacity duration-1000 ease-in-out"
            style={{ opacity: shown ? 1 : 0 }}
          >
            {/* Host-uploaded photos of arbitrary size; a plain img keeps focal-point control simple. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photo.url}
              alt={shown ? photo.alt : ""}
              decoding="async"
              fetchPriority={i === 0 ? "high" : "low"}
              className={`h-full w-full object-cover ${zooming ? "inv-kenburns" : ""}`}
              style={{ objectPosition: `${photo.focalX}% ${photo.focalY}%`, transformOrigin: `${photo.focalX}% ${photo.focalY}%` }}
            />
          </div>
        );
      })}
      {enabled && count > 1 && !reducedMotion ? (
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-pressed={paused}
          aria-label={paused ? labels.play : labels.pause}
          title={paused ? labels.play : labels.pause}
          className={`absolute z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur hover:bg-black/55 ${controlsClassName}`}
        >
          {paused ? (
            <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          ) : (
            <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <path d="M7 5h4v14H7zM13 5h4v14h-4z" />
            </svg>
          )}
        </button>
      ) : null}
    </>
  );
}
