"use client";

import { useId } from "react";
import { URL_PATTERN } from "@/lib/invitation/schema";

const inputClass =
  "mt-1 block w-full rounded-lg border border-line bg-white px-3 py-2 text-[0.95rem] text-ink placeholder:text-ink-soft/50 aria-[invalid=true]:border-red-600";

type Base = { label: string; hint?: string; className?: string };

function Hint({ id, hint, error }: { id: string; hint?: string; error?: string }) {
  if (error) {
    return (
      <p id={id} className="mt-1 text-xs text-red-700">
        {error}
      </p>
    );
  }
  return hint ? (
    <p id={id} className="mt-1 text-xs text-ink-soft">
      {hint}
    </p>
  ) : null;
}

export function TextField({
  label,
  hint,
  className,
  value,
  onChange,
  maxLength = 120,
  placeholder,
  required,
}: Base & {
  value: string | undefined;
  onChange: (value: string) => void;
  maxLength?: number;
  placeholder?: string;
  required?: boolean;
}) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
        {required ? <span className="text-ink-soft"> (required)</span> : null}
      </label>
      <input
        id={id}
        value={value ?? ""}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={inputClass}
      />
      <Hint id={`${id}-hint`} hint={hint} />
    </div>
  );
}

export function TextArea({
  label,
  hint = "Tip: wrap a short phrase in *asterisks* to show it in the script font.",
  className,
  value,
  onChange,
  maxLength = 2000,
  rows = 3,
  required,
}: Base & { value: string | undefined; onChange: (value: string) => void; maxLength?: number; rows?: number; required?: boolean }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
        {required ? <span className="text-ink-soft"> (required)</span> : null}
      </label>
      <textarea
        id={id}
        value={value ?? ""}
        maxLength={maxLength}
        rows={rows}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={inputClass}
      />
      <Hint id={`${id}-hint`} hint={hint} />
    </div>
  );
}

/** Link input that explains (but does not block typing) when the link is not http(s). */
export function UrlField({
  label,
  hint = "Paste a full link starting with https://",
  className,
  value,
  onChange,
}: Base & { value: string | undefined; onChange: (value: string) => void }) {
  const id = useId();
  const current = value ?? "";
  const error = current && !URL_PATTERN.test(current) ? "This link must start with https://" : undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        type="url"
        inputMode="url"
        value={current}
        maxLength={2048}
        placeholder="https://"
        onChange={(e) => onChange(e.target.value.trim())}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-hint`}
        className={inputClass}
      />
      <Hint id={`${id}-hint`} hint={hint} error={error} />
    </div>
  );
}

/** Date or time input; clearing it stores undefined (an empty string is not a valid date). */
export function DateTimeField({
  label,
  hint,
  className,
  type,
  value,
  onChange,
  required,
}: Base & { type: "date" | "time"; value: string | undefined; onChange: (value: string | undefined) => void; required?: boolean }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
        {required ? <span className="text-ink-soft"> (required)</span> : null}
      </label>
      <input
        id={id}
        type={type}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || undefined)}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={inputClass}
      />
      <Hint id={`${id}-hint`} hint={hint} />
    </div>
  );
}

export function SelectField<T extends string>({
  label,
  hint,
  className,
  value,
  options,
  onChange,
}: Base & { value: T | undefined; options: { value: T; label: string }[]; onChange: (value: T) => void }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <select
        id={id}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value as T)}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={inputClass}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <Hint id={`${id}-hint`} hint={hint} />
    </div>
  );
}

export function Toggle({
  label,
  hint,
  checked,
  onChange,
  className,
}: Base & { checked: boolean; onChange: (checked: boolean) => void }) {
  const id = useId();
  return (
    <div className={`flex items-start gap-3 ${className ?? ""}`}>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? "bg-ink" : "bg-line"}`}
      >
        <span
          className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-5" : ""}`}
        />
        <span className="sr-only">{label}</span>
      </button>
      <div>
        <label htmlFor={id} className="text-sm font-medium" aria-hidden>
          {label}
        </label>
        <Hint id={`${id}-hint`} hint={hint} />
      </div>
    </div>
  );
}

/** Move up / move down / remove controls for repeatable items. */
export function ItemControls({
  index,
  count,
  onMove,
  onRemove,
  name,
}: {
  index: number;
  count: number;
  onMove: (from: number, to: number) => void;
  onRemove?: () => void;
  name: string;
}) {
  const button = "rounded-md p-1.5 text-ink-soft hover:bg-paper-warm hover:text-ink disabled:opacity-30";
  return (
    <div className="flex shrink-0 items-center gap-0.5">
      <button type="button" className={button} disabled={index === 0} onClick={() => onMove(index, index - 1)} aria-label={`Move ${name} up`}>
        <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 19V5M5 12l7-7 7 7" />
        </svg>
      </button>
      <button
        type="button"
        className={button}
        disabled={index === count - 1}
        onClick={() => onMove(index, index + 1)}
        aria-label={`Move ${name} down`}
      >
        <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 5v14M5 12l7 7 7-7" />
        </svg>
      </button>
      {onRemove ? (
        <button type="button" className={`${button} hover:text-red-700`} onClick={onRemove} aria-label={`Remove ${name}`}>
          <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
          </svg>
        </button>
      ) : null}
    </div>
  );
}

export function AddButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-full border border-dashed border-ink/40 px-4 py-2 text-sm text-ink hover:border-ink hover:bg-paper-warm"
    >
      + {children}
    </button>
  );
}

export function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}
