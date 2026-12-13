"use client";

import { useId, useRef, useState, type Ref } from "react";
import type { GuestLabels } from "@/lib/invitation/labels";

export type RsvpConfig = {
  publicId: string;
  enabled: boolean;
  /** End of the deadline day in the event timezone, as epoch ms. */
  closesAtMs?: number;
  partySizeLimit: number;
  askContact: boolean;
  askMessage: boolean;
  /** Demo invitations never send anything to the server. */
  demo: boolean;
};

type Status =
  | { kind: "editing" }
  | { kind: "sending" }
  | { kind: "done"; attending: boolean }
  | { kind: "error"; message: string };

export function RsvpDialog({
  ref,
  config,
  labels,
}: {
  ref: Ref<HTMLDialogElement>;
  config: RsvpConfig;
  labels: GuestLabels;
}) {
  const formId = useId();
  const [status, setStatus] = useState<Status>({ kind: "editing" });
  const [attending, setAttending] = useState<"yes" | "no" | "">("");
  const [errors, setErrors] = useState<{ name?: string; attending?: string }>({});
  // One key per form fill: a double-click or a retry after a network error
  // cannot create two RSVPs.
  const idempotencyKey = useRef<string | null>(null);

  const reset = () => {
    setStatus({ kind: "editing" });
    setAttending("");
    setErrors({});
    idempotencyKey.current = null;
  };

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status.kind === "sending") return;
    const form = new FormData(event.currentTarget);
    const name = String(form.get("guestName") ?? "").trim();
    const nextErrors: typeof errors = {};
    if (!name) nextErrors.name = labels.nameRequired;
    if (!attending) nextErrors.attending = labels.attendRequired;
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      const firstInvalid = nextErrors.name
        ? event.currentTarget.querySelector<HTMLElement>("[name=guestName]")
        : event.currentTarget.querySelector<HTMLElement>("[name=attending]");
      firstInvalid?.focus();
      return;
    }

    idempotencyKey.current ??= crypto.randomUUID();
    const payload = {
      publicId: config.publicId,
      idempotencyKey: idempotencyKey.current,
      guestName: name,
      attending: attending === "yes",
      partySize: attending === "yes" ? Number(form.get("partySize") ?? 1) : 0,
      contact: String(form.get("contact") ?? "").trim() || undefined,
      message: String(form.get("message") ?? "").trim() || undefined,
      website: String(form.get("website") ?? ""), // honeypot
    };

    setStatus({ kind: "sending" });
    if (config.demo) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      setStatus({ kind: "done", attending: payload.attending });
      return;
    }
    try {
      const response = await fetch("/api/rsvp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        setStatus({ kind: "error", message: body?.error ?? labels.submitError });
        return;
      }
      setStatus({ kind: "done", attending: payload.attending });
    } catch {
      setStatus({ kind: "error", message: labels.submitError });
    }
  }

  const sizes = Array.from({ length: config.partySizeLimit }, (_, i) => i + 1);
  const field =
    "mt-1.5 block w-full rounded-lg border border-line bg-paper px-3.5 py-2.5 text-base text-ink placeholder:text-ink-soft/60 aria-[invalid=true]:border-red-600";

  return (
    <dialog
      ref={ref}
      className="inv-modal m-auto"
      aria-labelledby={`${formId}-title`}
      onClose={() => {
        if (status.kind === "done") reset();
      }}
    >
      <div className="max-h-[inherit] overflow-y-auto p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <h2 id={`${formId}-title`} className="font-display text-3xl">
            {labels.rsvpTitle}
          </h2>
          <form method="dialog">
            <button className="-mr-2 rounded-full p-2 text-ink-soft hover:bg-paper-warm" aria-label={labels.close}>
              <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </form>
        </div>

        {status.kind === "done" ? (
          <div className="py-8 text-center" role="status">
            <p className="font-script text-4xl text-accent">{labels.thanksHeading}</p>
            <p className="mt-3 text-lg">{status.attending ? labels.thanksYes : labels.thanksNo}</p>
            {config.demo ? <p className="mt-3 text-sm text-ink-soft">{labels.demoNote}</p> : null}
            <form method="dialog" className="mt-6">
              <button className="rounded-full border border-ink px-6 py-2.5">{labels.close}</button>
            </form>
          </div>
        ) : (
          <form onSubmit={onSubmit} noValidate className="mt-5 space-y-5">
            <div>
              <label htmlFor={`${formId}-name`} className="text-sm font-medium">
                {labels.guestName}
              </label>
              <input
                id={`${formId}-name`}
                name="guestName"
                autoComplete="name"
                maxLength={120}
                required
                aria-invalid={errors.name ? true : undefined}
                aria-describedby={errors.name ? `${formId}-name-err` : undefined}
                className={field}
              />
              {errors.name ? (
                <p id={`${formId}-name-err`} className="mt-1 text-sm text-red-700">
                  {errors.name}
                </p>
              ) : null}
            </div>

            <fieldset aria-describedby={errors.attending ? `${formId}-att-err` : undefined}>
              <legend className="text-sm font-medium">{labels.attending}</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {(["yes", "no"] as const).map((value) => (
                  <label
                    key={value}
                    className="flex cursor-pointer items-center gap-3 rounded-lg border border-line px-3.5 py-3 has-[:checked]:border-accent has-[:checked]:bg-paper-warm"
                  >
                    <input
                      type="radio"
                      name="attending"
                      value={value}
                      checked={attending === value}
                      onChange={() => setAttending(value)}
                      className="accent-[var(--accent)]"
                    />
                    <span>{value === "yes" ? labels.attendYes : labels.attendNo}</span>
                  </label>
                ))}
              </div>
              {errors.attending ? (
                <p id={`${formId}-att-err`} className="mt-1 text-sm text-red-700">
                  {errors.attending}
                </p>
              ) : null}
            </fieldset>

            {attending === "yes" && config.partySizeLimit > 1 ? (
              <div>
                <label htmlFor={`${formId}-size`} className="text-sm font-medium">
                  {labels.partySize}
                </label>
                <select id={`${formId}-size`} name="partySize" defaultValue="1" className={field}>
                  {sizes.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            {config.askContact ? (
              <div>
                <label htmlFor={`${formId}-contact`} className="text-sm font-medium">
                  {labels.contact}
                </label>
                <input id={`${formId}-contact`} name="contact" maxLength={120} autoComplete="email" className={field} />
              </div>
            ) : null}

            {config.askMessage ? (
              <div>
                <label htmlFor={`${formId}-msg`} className="text-sm font-medium">
                  {labels.note}
                </label>
                <textarea id={`${formId}-msg`} name="message" rows={3} maxLength={500} className={field} />
              </div>
            ) : null}

            {/* Honeypot: hidden from people and assistive tech; bots tend to fill it. */}
            <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
              <label>
                Website
                <input name="website" tabIndex={-1} autoComplete="off" />
              </label>
            </div>

            {status.kind === "error" ? (
              <p role="alert" className="rounded-lg bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
                {status.message}
              </p>
            ) : null}

            <p className="text-xs text-ink-soft">{labels.privacyNote}</p>

            <button
              type="submit"
              disabled={status.kind === "sending"}
              className="w-full rounded-full bg-[#141922] px-6 py-3 font-semibold text-white hover:bg-black disabled:opacity-60"
            >
              {status.kind === "sending" ? labels.submitting : status.kind === "error" ? labels.retry : labels.submit}
            </button>
          </form>
        )}
      </div>
    </dialog>
  );
}
