"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

type CopyState = "idle" | "copied" | "failed";

const noopSubscribe = () => () => {};

/** Copy with the Clipboard API; on failure, select the text so it can be copied by hand. */
export function useCopy(getInput: () => HTMLInputElement | null) {
  const [state, setState] = useState<CopyState>("idle");
  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 4000);
    return () => clearTimeout(timer);
  }, [state]);
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      const input = getInput();
      input?.focus();
      input?.select();
      setState("failed");
    }
  };
  return { state, copy };
}

/** Full link with Copy and Share buttons. Share falls back to copying. */
export function ShareLink({ url, title, compact = false }: { url: string; title: string; compact?: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { state, copy } = useCopy(() => inputRef.current);
  // Web Share is a browser capability: false on the server, real value after hydration.
  const canShare = useSyncExternalStore(
    noopSubscribe,
    () => typeof navigator.share === "function",
    () => false,
  );

  const share = async () => {
    try {
      await navigator.share({ title, text: `You're invited: ${title}`, url });
    } catch (error) {
      // Cancelled by the user: do nothing. Any other failure: copy instead.
      if (!(error instanceof DOMException && error.name === "AbortError")) await copy(url);
    }
  };

  return (
    <div className={compact ? "" : "space-y-3"}>
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor={`link-${url}`}>
          Invitation link
        </label>
        <input
          ref={inputRef}
          id={`link-${url}`}
          readOnly
          value={url}
          onFocus={(e) => e.currentTarget.select()}
          className="min-w-0 flex-1 rounded-lg border border-line bg-paper-warm px-3 py-2 font-mono text-sm"
        />
        <button
          type="button"
          onClick={() => copy(url)}
          className="rounded-full bg-ink px-4 py-2 text-sm font-medium text-paper hover:opacity-90"
        >
          Copy link
        </button>
        {canShare ? (
          <button type="button" onClick={share} className="rounded-full border border-ink px-4 py-2 text-sm font-medium hover:bg-paper-warm">
            Share
          </button>
        ) : null}
      </div>
      <p role="status" className="min-h-5 text-sm">
        {state === "copied" ? <span className="text-green-800">Link copied!</span> : null}
        {state === "failed" ? <span className="text-amber-800">Couldn&apos;t copy automatically — the link is selected, press Ctrl+C (or ⌘C).</span> : null}
      </p>
    </div>
  );
}
