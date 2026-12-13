"use client";

import { useRef } from "react";
import { useFormStatus } from "react-dom";
import { createInvitation } from "@/lib/invitations/actions";
import { EVENT_TYPE_ICONS, EVENT_TYPE_NAMES } from "@/lib/invitation/event-types";
import { EVENT_TYPES } from "@/lib/invitation/schema";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="rounded-full bg-ink px-6 py-3 font-semibold text-paper hover:opacity-90 disabled:opacity-60">
      {pending ? "Creating…" : "Create invitation"}
    </button>
  );
}

/** Celebration-type tiles, used in the dialog and on the empty dashboard. */
export function EventTypeTiles({ name = "eventType" }: { name?: string }) {
  return (
    <fieldset>
      <legend className="sr-only">Celebration type</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {EVENT_TYPES.map((type, i) => (
          <label
            key={type}
            className="flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border border-line bg-paper px-2 py-4 text-center text-sm transition-colors hover:border-ink/40 has-[:checked]:border-accent has-[:checked]:bg-paper-warm has-[:checked]:ring-1 has-[:checked]:ring-accent has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--focus)]"
          >
            <input type="radio" name={name} value={type} defaultChecked={i === 0} className="sr-only" />
            <span aria-hidden className="text-2xl">
              {EVENT_TYPE_ICONS[type]}
            </span>
            <span>{type === "other" ? "Other" : EVENT_TYPE_NAMES[type]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function NewInvitationButton({ label = "New invitation" }: { label?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-paper hover:opacity-90"
      >
        <span aria-hidden className="text-lg leading-none">+</span>
        {label}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="new-inv-title"
        className="m-auto w-[min(44rem,calc(100vw-2rem))] rounded-3xl p-0 backdrop:bg-black/50"
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <form action={createInvitation} className="p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id="new-inv-title" className="font-display text-3xl">
                What are you celebrating?
              </h2>
              <p className="mt-1 text-ink-soft">Pick one to start. You can change it, and everything else, later.</p>
            </div>
            <button type="button" onClick={() => dialog.current?.close()} className="-mr-2 rounded-full p-2 text-ink-soft hover:bg-paper-warm" aria-label="Close">
              <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
          <div className="mt-6">
            <EventTypeTiles />
          </div>
          <div className="mt-6 flex justify-end">
            <Submit />
          </div>
        </form>
      </dialog>
    </>
  );
}

/** Inline version for the empty dashboard. */
export function NewInvitationInline() {
  return (
    <form action={createInvitation} className="space-y-6">
      <EventTypeTiles />
      <div className="flex justify-center">
        <Submit />
      </div>
    </form>
  );
}
