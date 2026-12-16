"use client";

import { useId, useRef, useState, type Ref } from "react";
import { fill, type GuestLabels } from "@/lib/invitation/labels";

export type RsvpConfig = {
  publicId: string;
  enabled: boolean;
  /** End of the deadline day in the event timezone, as epoch ms. */
  closesAtMs?: number;
  partySizeLimit: number;
  /** The guest's name is checked against the host's list before the form is shown. */
  guestListOnly: boolean;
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
  // People coming, including the guest; each one after the guest gets a name field.
  const [partySize, setPartySize] = useState(1);
  const [errors, setErrors] = useState<{ name?: string; attending?: string; companions?: string }>({});
  // One key per form fill: a double-click or a retry after a network error
  // cannot create two RSVPs.
  const idempotencyKey = useRef<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  // Guest-list invitations: the seats reserved for the name once it is found.
  const [seats, setSeats] = useState<number | null>(null);
  const needsName = config.guestListOnly && seats === null;
  const maxParty = seats ?? config.partySizeLimit;

  const reset = () => {
    setStatus({ kind: "editing" });
    setAttending("");
    setPartySize(1);
    setErrors({});
    setSeats(null);
    idempotencyKey.current = null;
  };

  /** Posts to the server; returns the answer, or shows why it was refused. */
  async function send(url: string, payload: unknown): Promise<Record<string, unknown> | null> {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = ((await response.json().catch(() => null)) ?? {}) as Record<string, unknown>;
      if (response.ok) return body;
      const message =
        body.code === "not_invited"
          ? labels.notInvited
          : body.code === "already_responded"
            ? labels.alreadyResponded
            : typeof body.error === "string"
              ? body.error
              : labels.submitError;
      setStatus({ kind: "error", message });
    } catch {
      setStatus({ kind: "error", message: labels.submitError });
    }
    return null;
  }

  async function findName(guestName: string) {
    setStatus({ kind: "sending" });
    const found = config.demo
      ? { maxParty: config.partySizeLimit }
      : await send("/api/rsvp/lookup", { publicId: config.publicId, guestName });
    if (!found) return;
    setSeats(Number(found.maxParty) || 1);
    setStatus({ kind: "editing" });
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status.kind === "sending") return;
    const form = new FormData(event.currentTarget);
    const name = String(form.get("guestName") ?? "").trim();
    const nextErrors: typeof errors = {};
    if (!name) nextErrors.name = labels.nameRequired;
    if (!needsName && !attending) nextErrors.attending = labels.attendRequired;
    // Every person coming along needs a name; none of these fields exist for a party of one.
    const companions = form.getAll("companion").map((c) => String(c).trim());
    if (companions.includes("")) nextErrors.companions = labels.companionRequired;
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      const firstInvalid = nextErrors.name
        ? event.currentTarget.querySelector<HTMLElement>("[name=guestName]")
        : nextErrors.attending
          ? event.currentTarget.querySelector<HTMLElement>("[name=attending]")
          : event.currentTarget.querySelectorAll<HTMLElement>("[name=companion]")[companions.indexOf("")];
      firstInvalid?.focus();
      return;
    }

    if (needsName) {
      await findName(name);
      return;
    }

    idempotencyKey.current ??= crypto.randomUUID();
    const payload = {
      publicId: config.publicId,
      idempotencyKey: idempotencyKey.current,
      guestName: name,
      attending: attending === "yes",
      partySize: attending === "yes" ? partySize : 0,
      companions,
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
    if (await send("/api/rsvp", payload)) setStatus({ kind: "done", attending: payload.attending });
  }

  const sizes = Array.from({ length: maxParty }, (_, i) => i + 1);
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
                ref={nameRef}
                id={`${formId}-name`}
                name="guestName"
                autoComplete="name"
                maxLength={120}
                required
                readOnly={seats !== null}
                aria-invalid={errors.name ? true : undefined}
                aria-describedby={errors.name ? `${formId}-name-err` : needsName ? `${formId}-name-hint` : undefined}
                className={`${field} read-only:bg-paper-warm`}
              />
              {errors.name ? (
                <p id={`${formId}-name-err`} className="mt-1 text-sm text-red-700">
                  {errors.name}
                </p>
              ) : needsName ? (
                <p id={`${formId}-name-hint`} className="mt-1 text-sm text-ink-soft">
                  {labels.nameAsInvited}
                </p>
              ) : null}
              {seats !== null ? (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
                  <p role="status">{seats === 1 ? labels.seatsOne : fill(labels.seatsMany, { count: String(seats) })}</p>
                  <button
                    type="button"
                    disabled={status.kind === "sending"}
                    onClick={() => {
                      setSeats(null);
                      setPartySize(1);
                      setStatus({ kind: "editing" });
                      idempotencyKey.current = null;
                      nameRef.current?.focus();
                    }}
                    className="text-accent underline"
                  >
                    {labels.changeName}
                  </button>
                </div>
              ) : null}
            </div>

            {needsName ? null : (
              <>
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

                {attending === "yes" && maxParty > 1 ? (
                  <div>
                    <label htmlFor={`${formId}-size`} className="text-sm font-medium">
                      {labels.partySize}
                    </label>
                    <select
                      id={`${formId}-size`}
                      name="partySize"
                      value={partySize}
                      onChange={(e) => {
                        setPartySize(Number(e.target.value));
                        setErrors((current) => ({ ...current, companions: undefined }));
                      }}
                      className={field}
                    >
                      {sizes.map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}

                {attending === "yes" && partySize > 1 ? (
                  <fieldset aria-describedby={errors.companions ? `${formId}-comp-err` : undefined}>
                    <legend className="text-sm font-medium">{labels.companionNames}</legend>
                    {sizes.slice(0, partySize - 1).map((n) => {
                      const label = fill(labels.companionName, { number: String(n) });
                      return (
                        <input
                          key={n}
                          name="companion"
                          aria-label={label}
                          placeholder={label}
                          maxLength={120}
                          autoComplete="off"
                          required
                          className={`${field} ${errors.companions ? "invalid:border-red-600" : ""}`}
                        />
                      );
                    })}
                    {errors.companions ? (
                      <p id={`${formId}-comp-err`} role="alert" className="mt-1 text-sm text-red-700">
                        {errors.companions}
                      </p>
                    ) : null}
                  </fieldset>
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

              </>
            )}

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
              {status.kind === "sending"
                ? needsName
                  ? labels.findingName
                  : labels.submitting
                : needsName
                  ? labels.findName
                  : status.kind === "error"
                    ? labels.retry
                    : labels.submit}
            </button>
          </form>
        )}
      </div>
    </dialog>
  );
}
