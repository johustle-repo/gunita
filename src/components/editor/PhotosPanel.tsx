"use client";

import { useRef, useState } from "react";
import { deletePhoto } from "@/lib/invitations/actions";
import type { InvitationContent, Photo } from "@/lib/invitation/schema";
import { TextField, Toggle } from "./fields";

import { MAX_PHOTOS, uploadPhoto } from "./upload";

/** Removes every reference to a deleted photo. */
export function withoutPhoto(content: InvitationContent, photoId: string): InvitationContent {
  const clear = (id: string | undefined) => (id === photoId ? undefined : id);
  return {
    ...content,
    photos: content.photos.filter((p) => p.id !== photoId),
    coverPhotoId: clear(content.coverPhotoId),
    venuePhotoId: clear(content.venuePhotoId),
    receptionPhotoId: clear(content.receptionPhotoId),
    sections: content.sections.map((s) => {
      const base = { ...s, heroPhotoId: clear(s.heroPhotoId) };
      if (base.type === "map") return { ...base, content: { ...base.content, mapPhotoId: clear(base.content.mapPhotoId) } };
      if (base.type === "text") return { ...base, content: { ...base.content, photoIds: base.content.photoIds?.filter((id) => id !== photoId) } };
      if (base.type === "attire") {
        const groups = base.content.groups.map((g) => ({ ...g, photoId: clear(g.photoId), photoIds: g.photoIds?.filter((id) => id !== photoId) }));
        return { ...base, content: { ...base.content, groups } };
      }
      return base;
    }),
  };
}

export function PhotosPanel({
  invitationId,
  content,
  onChange,
}: {
  invitationId: number;
  content: InvitationContent;
  onChange: (update: (c: InvitationContent) => InvitationContent) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const photos = content.photos;

  async function upload(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError(null);
    const room = MAX_PHOTOS - photos.length;
    const list = [...files].slice(0, Math.max(0, room));
    if (list.length < files.length) setError(`You can have up to ${MAX_PHOTOS} photos.`);
    for (const file of list) {
      setUploading((n) => n + 1);
      try {
        const photo = await uploadPhoto(invitationId, file);
        onChange((c) => ({ ...c, photos: [...c.photos, photo], coverPhotoId: c.coverPhotoId ?? photo.id }));
      } catch (e) {
        setError(e instanceof Error ? e.message : "Upload failed.");
      } finally {
        setUploading((n) => n - 1);
      }
    }
    if (inputRef.current) inputRef.current.value = "";
  }

  async function remove(photo: Photo) {
    if (!window.confirm("Delete this photo? It will be removed from every section that uses it.")) return;
    const result = await deletePhoto(invitationId, photo.id);
    if (!result.ok) {
      setError("Couldn't delete the photo. Please try again.");
      return;
    }
    onChange((c) => withoutPhoto(c, photo.id));
  }

  const patch = (id: string, p: Partial<Photo>) =>
    onChange((c) => ({ ...c, photos: c.photos.map((x) => (x.id === id ? { ...x, ...p } : x)) }));

  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-soft">
        Use your own photos (or ones you have permission to use). The cover photo is shown in the arch on the first
        screen; each section can show its own photo beside its title (Sections tab). Location data is removed from uploaded photos.
      </p>
      <div>
        <input
          ref={inputRef}
          id="photo-upload"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="sr-only"
          onChange={(e) => upload(e.target.files)}
        />
        <label
          htmlFor="photo-upload"
          className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-paper hover:opacity-90"
        >
          {uploading > 0 ? `Uploading ${uploading}…` : "Upload photos"}
        </label>
        <span className="ml-3 text-xs text-ink-soft">
          {photos.length}/{MAX_PHOTOS} · JPG, PNG or WebP
        </span>
      </div>
      <Toggle
        label="Rotate cover photos automatically"
        hint="The cover changes every few seconds with a soft fade. Guests can pause it. Map and attire images are not included."
        checked={content.slideshow ?? true}
        onChange={(v) => onChange((c) => ({ ...c, slideshow: v }))}
      />
      {error ? (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      ) : null}

      <ul className="space-y-4">
        {photos.map((photo, i) => (
          <li key={photo.id} className="rounded-xl border border-line bg-white p-3">
            <div className="flex gap-3">
              <button
                type="button"
                className="relative h-28 w-28 shrink-0 cursor-crosshair overflow-hidden rounded-lg bg-paper-warm"
                aria-label="Set the focus point: click the part of the photo that should always stay visible"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  patch(photo.id, {
                    focalX: Math.round(((e.clientX - rect.left) / rect.width) * 100),
                    focalY: Math.round(((e.clientY - rect.top) / rect.height) * 100),
                  });
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.url} alt="" className="h-full w-full object-contain" />
                <span
                  aria-hidden
                  className="absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-black/40 shadow"
                  style={{ left: `${photo.focalX}%`, top: `${photo.focalY}%` }}
                />
              </button>
              <div className="min-w-0 flex-1 space-y-2">
                <TextField
                  label="Description (alt text)"
                  hint="Describe the photo for guests using screen readers."
                  value={photo.alt}
                  onChange={(v) => patch(photo.id, { alt: v })}
                />
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="radio"
                      name="cover-photo"
                      checked={content.coverPhotoId === photo.id}
                      onChange={() => onChange((c) => ({ ...c, coverPhotoId: photo.id }))}
                      className="accent-[var(--ink)]"
                    />
                    Cover photo
                  </label>
                  <button type="button" onClick={() => remove(photo)} className="text-red-700 hover:underline">
                    Delete
                  </button>
                  <span className="text-xs text-ink-soft">Photo {i + 1} · click the image to set its focus point</span>
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {photos.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-ink-soft">
          No photos yet. Without a photo, the invitation uses a soft colored cover.
        </p>
      ) : null}
    </div>
  );
}
