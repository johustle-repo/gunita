"use client";

import { useEffect, useState } from "react";
import { buildIcs, googleCalendarUrl, type CalendarEvent } from "@/lib/invitation/calendar";
import { countdown, type CountdownState } from "@/lib/invitation/time";
import type { GuestLabels } from "@/lib/invitation/labels";

export function Countdown({ startMs, endMs, labels }: { startMs: number; endMs: number; labels: GuestLabels }) {
  // Rendered only after mount so server and client markup always match.
  const [state, setState] = useState<CountdownState | null>(null);

  useEffect(() => {
    const tick = () => setState(countdown(startMs, endMs, Date.now()));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [startMs, endMs]);

  if (!state) return <p className="h-6" aria-hidden />;
  if (state.kind !== "upcoming") {
    return <p className="text-base text-ink-soft">{state.kind === "ongoing" ? labels.ongoing : labels.ended}</p>;
  }
  const parts: [number, string][] = [
    [state.days, labels.days],
    [state.hours, labels.hours],
    [state.minutes, labels.minutes],
    [state.seconds, labels.seconds],
  ];
  return (
    <div role="timer" aria-label={labels.countdownLabel}>
      {/* Screen readers get a stable summary instead of a value that changes every second. */}
      <span className="sr-only">
        {state.days} {labels.days}
      </span>
      <p aria-hidden className="flex justify-center gap-2 tabular-nums text-ink-soft sm:gap-3">
        {parts.map(([value, unit]) => (
          <span
            key={unit}
            className="flex w-[4.25rem] flex-col items-center rounded-xl border border-line/80 bg-paper/70 py-2.5 backdrop-blur-sm sm:w-20"
          >
            <span className="font-display text-[2rem] leading-none text-ink sm:text-[2.5rem]">{String(value).padStart(2, "0")}</span>
            <span className="mt-1.5 text-[0.65rem] tracking-[0.16em] uppercase">{unit}</span>
          </span>
        ))}
      </p>
    </div>
  );
}

export function AddToCalendar({
  event,
  labels,
  summaryClassName = "inv-link",
}: {
  event: CalendarEvent;
  labels: GuestLabels;
  summaryClassName?: string;
}) {
  const download = () => {
    const ics = buildIcs(event, Date.now());
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${event.title.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "event"}.ics`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <details className="group relative inline-block">
      <summary className={`${summaryClassName} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
        {labels.addToCalendar}
      </summary>
      <div className="absolute left-0 z-10 mt-2 w-52 rounded-xl border border-line bg-paper p-1.5 text-left shadow-lg">
        <a
          href={googleCalendarUrl(event)}
          target="_blank"
          rel="noopener noreferrer"
          className="block rounded-lg px-3 py-2 hover:bg-paper-warm"
        >
          {labels.googleCalendar}
        </a>
        <button type="button" onClick={download} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-paper-warm">
          {labels.downloadIcs}
        </button>
      </div>
    </details>
  );
}

export function CopyText({ text, labels, buttonClassName = "inv-link" }: { text: string; labels: GuestLabels; buttonClassName?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 4000);
  };
  return (
    <span className="inline-flex flex-col items-start">
      <button type="button" onClick={copy} className={buttonClassName}>
        {labels.copyAddress}
      </button>
      <span role="status" className="mt-1 text-xs text-ink-soft">
        {state === "copied" ? labels.copied : state === "failed" ? labels.copyFailed : ""}
      </span>
    </span>
  );
}
