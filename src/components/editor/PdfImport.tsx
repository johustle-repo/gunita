"use client";

import { useRef, useState } from "react";
import { applyPdfImport, type PdfExtraction } from "@/lib/invitation/pdf-import";
import type { InvitationContent } from "@/lib/invitation/schema";

const MAX_BYTES = 4 * 1024 * 1024;

type State =
  | { kind: "idle" }
  | { kind: "reading" }
  | { kind: "done"; checks: string[] }
  | { kind: "error"; message: string };

/** "Fill from a PDF": reads the host's designed invitation and fills in the editor. */
export function PdfImport({
  invitationId,
  getContent,
  onChange,
}: {
  invitationId: number;
  /** The newest content when the PDF comes back (the host may keep editing meanwhile). */
  getContent: () => InvitationContent;
  onChange: (update: (c: InvitationContent) => InvitationContent) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>({ kind: "idle" });

  async function read(file: File | undefined) {
    if (inputRef.current) inputRef.current.value = "";
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setState({ kind: "error", message: "Please choose a PDF file." });
      return;
    }
    if (file.size > MAX_BYTES) {
      setState({ kind: "error", message: "The PDF is larger than 4 MB. Try exporting it smaller (e.g. “Compress” in Canva)." });
      return;
    }
    const ok = window.confirm(
      "Fill in this invitation from your PDF?\n\nThe names, date, venues, entourage, attire, notes and gift message will be replaced with what's in the PDF. Your photos, theme and RSVP settings stay as they are.",
    );
    if (!ok) return;

    setState({ kind: "reading" });
    try {
      const form = new FormData();
      form.append("file", file, file.name);
      const response = await fetch(`/api/invitations/${invitationId}/import-pdf`, { method: "POST", body: form });
      const data = (await response.json().catch(() => ({}))) as { extraction?: PdfExtraction; error?: string };
      if (!response.ok || !data.extraction) throw new Error(data.error ?? "Reading the PDF failed. Please try again.");
      const result = applyPdfImport(getContent(), data.extraction);
      onChange(() => result.content);
      setState({ kind: "done", checks: result.checks });
    } catch (e) {
      setState({ kind: "error", message: e instanceof Error ? e.message : "Reading the PDF failed. Please try again." });
    }
  }

  return (
    <section aria-labelledby="pdf-import-title" className="rounded-xl border border-line bg-white p-4">
      <h2 id="pdf-import-title" className="font-medium">
        Already have an invitation PDF?
      </h2>
      <p className="mt-1 text-sm text-ink-soft">
        Upload it (for example, one made in Canva) and Gunita fills in the details, entourage and notes for you to check.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <input
          ref={inputRef}
          id="pdf-import"
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only"
          disabled={state.kind === "reading"}
          onChange={(e) => void read(e.target.files?.[0])}
        />
        <label
          htmlFor="pdf-import"
          aria-disabled={state.kind === "reading"}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-paper hover:opacity-90 aria-disabled:cursor-wait aria-disabled:opacity-60"
        >
          {state.kind === "reading" ? "Reading your PDF…" : "Fill from a PDF"}
        </label>
        <span className="text-xs text-ink-soft">PDF, up to 4 MB</span>
      </div>
      <p className="mt-2 text-xs text-ink-soft">
        The PDF&apos;s text is sent to Groq, an AI service, to read the details. Gunita doesn&apos;t keep the file.
      </p>

      <div role="status" aria-live="polite">
        {state.kind === "reading" ? (
          <p className="mt-3 text-sm text-ink-soft">This usually takes a few seconds.</p>
        ) : null}
        {state.kind === "done" ? (
          <div className="mt-3 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-900">
            <p className="font-medium">Filled in from your PDF. Please check every detail before publishing.</p>
            {state.checks.length > 0 ? (
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {state.checks.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </div>
      {state.kind === "error" ? (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {state.message}
        </p>
      ) : null}
    </section>
  );
}
