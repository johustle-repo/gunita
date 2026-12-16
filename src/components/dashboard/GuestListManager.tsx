"use client";

import { useRef, useState, useTransition } from "react";
import { Toggle } from "@/components/editor/fields";
import { clearGuests, deleteGuest, importGuests, setGuestListOnly, updateGuest } from "@/lib/invitations/actions";
import { decodeText, MAX_CAN_BRING, MAX_GUESTS, parseDelimited, parseGuestRows, type ParsedGuest } from "@/lib/invitations/guest-list";
import type { Guest } from "@/lib/invitations/types";

const MAX_BYTES = 2 * 1024 * 1024;
const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;
const smallSelect = "rounded-lg border border-line bg-white px-2 py-1 text-ink";
const numberOptions = Array.from({ length: MAX_CAN_BRING + 1 }, (_, n) => (
  <option key={n} value={n}>
    {n}
  </option>
));

const FILTERS = [
  { id: "all", label: "All", test: () => true },
  { id: "waiting", label: "No reply yet", test: (g: Guest) => !g.response },
  { id: "yes", label: "Attending", test: (g: Guest) => g.response?.attending === true },
  { id: "no", label: "Can't attend", test: (g: Guest) => g.response?.attending === false },
] as const;

export function GuestListManager({ invitationId, guests, guestListOnly }: { invitationId: number; guests: Guest[]; guestListOnly: boolean }) {
  const [pending, start] = useTransition();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const [error, setError] = useState("");

  /** Runs a change; the page then shows the saved list. */
  const run = (change: () => Promise<{ ok: boolean; message?: string }>) =>
    start(async () => {
      setError("");
      const result = await change().catch(() => ({ ok: false, message: undefined }));
      if (!result.ok) setError(result.message ?? "Couldn't save the change. Please try again.");
    });

  const shown = guests.filter(FILTERS.find((f) => f.id === filter)!.test);
  const invited = guests.reduce((sum, g) => sum + 1 + g.canBring, 0);

  return (
    <>
      <div className="mt-6 rounded-xl border border-line bg-white p-4">
        <Toggle
          label="Only guests on this list can RSVP"
          hint="Anyone else is told their name isn't on the guest list."
          checked={guestListOnly}
          onChange={(on) => {
            if (!pending) run(() => setGuestListOnly(invitationId, on));
          }}
        />
        {guestListOnly && guests.length === 0 ? (
          <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Your list is empty, so nobody can RSVP yet. Add your guests below.</p>
        ) : null}
        {!guestListOnly && guests.length > 0 ? (
          <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
            This is off, so anyone with the invitation link can RSVP and the numbers below are not enforced.
          </p>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      ) : null}

      <AddGuests invitationId={invitationId} />

      {guests.length > 0 ? (
        <section aria-labelledby="guests-title" className="mt-10">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="guests-title" className="font-display text-2xl">
              {guests.length} {guests.length === 1 ? "guest" : "guests"}, up to {people(invited)}
            </h2>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                if (window.confirm("Remove everyone from the guest list? Responses you already received are kept.")) run(() => clearGuests(invitationId));
              }}
              className="rounded-md px-2 py-1 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
            >
              Remove all
            </button>
          </div>

          <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filter guests">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
                className="rounded-full border border-line px-3.5 py-1.5 text-sm hover:border-ink/40 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-paper"
              >
                {f.label} ({guests.filter(f.test).length})
              </button>
            ))}
          </div>

          <div className="mt-4 overflow-x-auto rounded-xl border border-line">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Guest list</caption>
              <thead className="bg-paper-warm text-ink-soft">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Name</th>
                  <th scope="col" className="px-4 py-3 font-medium">Can bring</th>
                  <th scope="col" className="px-4 py-3 font-medium">Reply</th>
                  <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shown.map((g) => (
                  <tr key={g.id}>
                    <td className="px-4 py-3 font-medium">{g.name}</td>
                    <td className="px-4 py-3">
                      <select
                        value={g.canBring}
                        disabled={pending}
                        aria-label={`People ${g.name} can bring`}
                        onChange={(e) => {
                          const canBring = Number(e.target.value);
                          run(() => updateGuest(invitationId, g.id, canBring));
                        }}
                        className={smallSelect}
                      >
                        {numberOptions}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      {!g.response ? (
                        <span className="text-ink-soft">No reply yet</span>
                      ) : g.response.attending ? (
                        `Attending, ${people(g.response.partySize)}`
                      ) : (
                        "Can't attend"
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => {
                          const kept = g.response ? " Their response is kept." : "";
                          if (window.confirm(`Remove ${g.name} from the guest list?${kept}`)) run(() => deleteGuest(invitationId, g.id));
                        }}
                        className="rounded-md px-2 py-1 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
                        aria-label={`Remove ${g.name}`}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
                {shown.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-ink-soft">
                      No guests here.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </>
  );
}

/** Upload or paste names, check what was read, then save. */
function AddGuests({ invitationId }: { invitationId: number }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [rows, setRows] = useState<ParsedGuest[] | null>(null);
  const [fallback, setFallback] = useState(0);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [saving, start] = useTransition();

  function review(parsed: ParsedGuest[]) {
    setDone("");
    if (parsed.length === 0) return setError("No names found. Put one guest per row, with the name first.");
    if (parsed.length > MAX_GUESTS) return setError(`A guest list can have up to ${MAX_GUESTS} names. This one has ${parsed.length}.`);
    setError("");
    setRows(parsed);
  }

  async function readFile(file: File | undefined) {
    if (inputRef.current) inputRef.current.value = "";
    if (!file) return;
    setDone("");
    const name = file.name.toLowerCase();
    if (file.size > MAX_BYTES) return setError("The file is larger than 2 MB. Please upload only the guest list.");
    if (!/\.(xlsx|csv|txt|tsv)$/.test(name)) return setError("Please choose an Excel (.xlsx) or CSV file. Older .xls files need to be saved as .xlsx first.");
    try {
      if (name.endsWith(".xlsx")) {
        const { readSheet } = await import("read-excel-file/browser");
        review(parseGuestRows(await readSheet(file)));
      } else {
        review(parseGuestRows(parseDelimited(decodeText(await file.arrayBuffer()))));
      }
    } catch (e) {
      console.error("guest list file", e);
      setError("This file couldn't be read. Try saving it again as .xlsx or CSV, or paste the names instead.");
    }
  }

  function save(list: ParsedGuest[]) {
    start(async () => {
      const result = await importGuests(
        invitationId,
        list.map((g) => ({ name: g.name, canBring: g.canBring ?? fallback })),
      ).catch(() => ({ ok: false as const, message: "Couldn't save the list. Please try again." }));
      if (!result.ok) return setError(result.message);
      setError("");
      setRows(null);
      setText("");
      const updated = result.updated ? `, ${result.updated} already on the list and updated` : "";
      const repeated = result.repeated.length ? ` Listed more than once, so kept once: ${result.repeated.join(", ")}.` : "";
      setDone(`${result.added} added${updated}.${repeated}`);
    });
  }

  const missing = rows?.filter((g) => g.canBring === null).length ?? 0;

  return (
    <section aria-labelledby="add-guests-title" className="mt-6 rounded-xl border border-line bg-white p-4">
      <h2 id="add-guests-title" className="font-medium">
        {rows ? "Check the list before saving" : "Add guests"}
      </h2>

      {rows ? (
        <>
          {missing > 0 ? (
            <p className="mt-2 text-sm">
              <label htmlFor="guest-fallback">
                {missing} {missing === 1 ? "guest has" : "guests have"} no usable number. They can bring
              </label>{" "}
              <select id="guest-fallback" value={fallback} onChange={(e) => setFallback(Number(e.target.value))} className={smallSelect}>
                {numberOptions}
              </select>
            </p>
          ) : null}
          <div className="mt-3 max-h-80 overflow-auto rounded-lg border border-line">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Guests read from your list</caption>
              <thead className="sticky top-0 bg-paper-warm text-ink-soft">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">Name</th>
                  <th scope="col" className="px-3 py-2 font-medium">Can bring</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((g, i) => (
                  <tr key={i}>
                    <td className="px-3 py-2">{g.name}</td>
                    <td className="px-3 py-2">
                      {g.canBring ?? fallback}
                      {g.badNumber ? <span className="ml-2 text-xs text-amber-800">“{g.badNumber}” in your list can&apos;t be used</span> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => save(rows)}
              className="rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-paper hover:opacity-90 disabled:opacity-60"
            >
              {saving ? "Saving…" : `Save ${rows.length} ${rows.length === 1 ? "guest" : "guests"}`}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                setRows(null);
                setError("");
              }}
              className="rounded-full border border-line px-5 py-2.5 text-sm hover:bg-paper-warm"
            >
              Cancel
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="mt-1 text-sm text-ink-soft">
            Upload an Excel or CSV file with two columns: <strong className="font-medium text-ink">Name</strong> and{" "}
            <strong className="font-medium text-ink">Can bring</strong>. The number doesn&apos;t count the guest, so 2 means a party of up to 3. A name
            that is already on the list gets the new number.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <input
              ref={inputRef}
              id="guest-file"
              type="file"
              accept=".xlsx,.csv,.tsv,.txt"
              className="peer sr-only"
              onChange={(e) => void readFile(e.target.files?.[0])}
            />
            <label
              htmlFor="guest-file"
              className="cursor-pointer rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-paper hover:opacity-90 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2"
            >
              Upload a list
            </label>
            <span className="text-xs text-ink-soft">.xlsx or .csv</span>
          </div>
          <form
            className="mt-4"
            onSubmit={(e) => {
              e.preventDefault();
              review(parseGuestRows(parseDelimited(text)));
            }}
          >
            <label htmlFor="guest-text" className="text-sm font-medium">
              Or type or paste names, one per line
            </label>
            <textarea
              id="guest-text"
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={"Juan dela Cruz, 2\nAna Reyes, 0"}
              className="mt-1 block w-full rounded-lg border border-line bg-white px-3 py-2 text-[0.95rem] text-ink placeholder:text-ink-soft/50"
            />
            <button type="submit" disabled={!text.trim()} className="mt-2 rounded-full border border-line px-5 py-2 text-sm hover:bg-paper-warm disabled:opacity-50">
              Review names
            </button>
          </form>
        </>
      )}

      {error ? (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      ) : null}
      <p role="status" className={done ? "mt-3 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-900" : "sr-only"}>
        {done}
      </p>
    </section>
  );
}
