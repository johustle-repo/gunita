"use client";

import { useId, useRef, useState } from "react";
import type { Photo } from "@/lib/invitation/schema";

/** Uploads one file into the invitation's photos and returns the new photo's id. */
export type UploadToLibrary = (file: File, alt: string) => Promise<string>;

const ACCEPT = "image/jpeg,image/png,image/webp";

function UploadButton({
  label,
  multiple,
  busy,
  onFiles,
}: {
  label: string;
  multiple?: boolean;
  busy: number;
  onFiles: (files: File[]) => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={input}
        id={id}
        type="file"
        accept={ACCEPT}
        multiple={multiple}
        className="sr-only"
        onChange={(e) => {
          onFiles([...(e.target.files ?? [])]);
          if (input.current) input.current.value = "";
        }}
      />
      <label htmlFor={id} className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-ink/25 px-4 py-2 text-sm hover:border-ink">
        {busy > 0 ? `Uploading${busy > 1 ? ` ${busy}` : ""}…` : label}
      </label>
    </>
  );
}

function PickExisting({ photos, exclude, onPick, label }: { photos: Photo[]; exclude: string[]; onPick: (id: string) => void; label: string }) {
  const others = photos.filter((p) => !exclude.includes(p.id));
  if (others.length === 0) return null;
  return (
    <select aria-label={label} value="" onChange={(e) => e.target.value && onPick(e.target.value)} className="rounded-full border border-line bg-white px-3 py-2 text-sm">
      <option value="">Or pick an uploaded photo…</option>
      {others.map((p, i) => (
        <option key={p.id} value={p.id}>
          {p.alt || `Photo ${i + 1}`}
        </option>
      ))}
    </select>
  );
}

/** One photo (e.g. of the venue): upload a new one, pick an uploaded one, or remove it. */
export function PhotoPicker({
  label,
  hint,
  value,
  photos,
  upload,
  alt,
  onChange,
}: {
  label: string;
  hint?: string;
  value: string | undefined;
  photos: Photo[];
  upload: UploadToLibrary;
  /** Description given to a newly uploaded photo. */
  alt: string;
  onChange: (id: string | undefined) => void;
}) {
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const current = value ? photos.find((p) => p.id === value) : undefined;

  async function add(files: File[]) {
    const file = files[0];
    if (!file) return;
    setError(null);
    setBusy(1);
    try {
      onChange(await upload(file, alt));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(0);
    }
  }

  return (
    <div>
      <p className="text-sm font-medium">{label}</p>
      {hint ? <p className="text-xs text-ink-soft">{hint}</p> : null}
      {current ? (
        <div className="relative mt-2 aspect-[16/9] w-full max-w-sm overflow-hidden rounded-lg border border-line bg-paper-warm">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={current.url} alt={current.alt || label} className="h-full w-full object-cover" />
          <button
            type="button"
            onClick={() => onChange(undefined)}
            title="Remove from here (the photo stays in the Photos tab)"
            className="absolute top-1.5 right-1.5 rounded-full bg-black/60 px-3 py-1 text-xs text-white hover:bg-black/80"
          >
            Remove
          </button>
        </div>
      ) : null}
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <UploadButton label={current ? "Upload a different photo" : "Upload photo"} busy={busy} onFiles={(f) => void add(f)} />
        <PickExisting photos={photos} exclude={value ? [value] : []} onPick={onChange} label={`Use an uploaded photo for: ${label}`} />
      </div>
      {error ? (
        <p role="alert" className="mt-1 text-xs text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Several photos (e.g. in a Text section), up to `max`. */
export function PhotoListPicker({
  label,
  hint,
  value,
  photos,
  upload,
  alt,
  max,
  onChange,
}: {
  label: string;
  hint?: string;
  value: string[];
  photos: Photo[];
  upload: UploadToLibrary;
  alt: string;
  max: number;
  onChange: (ids: string[]) => void;
}) {
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const byId = new Map(photos.map((p) => [p.id, p]));
  const chosen = value.map((id) => byId.get(id)).filter((p): p is Photo => !!p);
  const room = max - chosen.length;

  async function add(files: File[]) {
    setError(null);
    const list = files.slice(0, Math.max(0, room));
    if (list.length < files.length) setError(`Up to ${max} photos here.`);
    let next = [...value];
    for (const file of list) {
      setBusy((n) => n + 1);
      try {
        next = [...next, await upload(file, alt)];
        onChange(next);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Upload failed.");
      } finally {
        setBusy((n) => n - 1);
      }
    }
  }

  return (
    <div>
      <p className="text-sm font-medium">{label}</p>
      {hint ? <p className="text-xs text-ink-soft">{hint}</p> : null}
      {chosen.length > 0 ? (
        <ul className="mt-2 grid grid-cols-3 gap-2">
          {chosen.map((photo, k) => (
            <li key={photo.id} className="relative aspect-square overflow-hidden rounded-lg border border-line bg-paper-warm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.url} alt={photo.alt || `Photo ${k + 1}`} className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => onChange(value.filter((id) => id !== photo.id))}
                aria-label={`Remove photo ${k + 1} from here`}
                title="Remove from here (the photo stays in the Photos tab)"
                className="absolute top-1 right-1 flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white hover:bg-black/75"
              >
                <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {room > 0 ? (
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <UploadButton label="Upload photos" multiple busy={busy} onFiles={(f) => void add(f)} />
          <PickExisting photos={photos} exclude={value} onPick={(id) => onChange([...value, id])} label={`Add an uploaded photo to: ${label}`} />
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="mt-1 text-xs text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
