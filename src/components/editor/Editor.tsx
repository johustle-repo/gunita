"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { changeStatus, deleteInvitation, saveInvitation } from "@/lib/invitations/actions";
import type { HostInvitation, InvitationStatus } from "@/lib/invitations/types";
import { describeIssue, publishIssues, type Issue } from "@/lib/invitation/checklist";
import { toPreview } from "@/lib/invitation/preview";
import { EVENT_TYPE_OPTIONS, defaultCelebrationLine } from "@/lib/invitation/event-types";
import { THEME_IDS, THEME_INFO } from "@/lib/invitation/themes";
import { attirePhotoIds, draftContentSchema, type InvitationContent, type Section, type SectionType } from "@/lib/invitation/schema";
import { Wordmark } from "@/components/brand/Wordmark";
import { DateTimeField, ItemControls, SelectField, TextArea, TextField, Toggle, move } from "./fields";
import { PdfImport } from "./PdfImport";
import { PhotosPanel } from "./PhotosPanel";
import { MAX_PHOTOS, uploadPhoto } from "./upload";
import { PhotoSelect, SectionContentEditor } from "./SectionEditors";
import { ShareLink } from "./ShareLink";
import { GoogleMapsLinkField } from "./GoogleMapsLinkField";
import { PhotoPicker } from "./PhotoPickers";
import { ADDABLE_SECTIONS, newSection } from "@/lib/invitation/template";
import { moveLegacyVenues } from "@/lib/invitation/maps";

type Tab = "details" | "photos" | "rsvp" | "sections";
type SaveState =
  | { kind: "saved" }
  | { kind: "pending" }
  | { kind: "saving" }
  | { kind: "invalid"; message: string }
  | { kind: "conflict" }
  | { kind: "error"; message: string };

const TABS: { id: Tab; label: string }[] = [
  { id: "details", label: "Details" },
  { id: "photos", label: "Photos" },
  { id: "rsvp", label: "RSVP" },
  { id: "sections", label: "Sections" },
];



const STATUS_LABEL: Record<InvitationStatus, string> = { draft: "Draft", published: "Published", archived: "Archived" };

/** Edits saved in this browser that never reached the server (e.g. closed tab, lost connection). */
function readUnsaved(key: string, initial: HostInvitation): InvitationContent | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const saved = JSON.parse(raw) as { baseVersion: number; content: unknown };
    const parsed = draftContentSchema.safeParse(saved.content);
    if (saved.baseVersion === initial.version && parsed.success && JSON.stringify(parsed.data) !== JSON.stringify(initial.content)) {
      return parsed.data;
    }
    localStorage.removeItem(key);
  } catch {
    localStorage.removeItem(key);
  }
  return null;
}

function timezones(current: string): string[] {
  let zones: string[] = [];
  try {
    zones = Intl.supportedValuesOf("timeZone");
  } catch {
    zones = ["Asia/Manila"];
  }
  return zones.includes(current) ? zones : [current, ...zones];
}

export function Editor({ initial, publicUrl }: { initial: HostInvitation; publicUrl: string }) {
  const id = initial.id;
  const storageKey = `gunita:unsaved:${id}`;
  const [content, setContent] = useState<InvitationContent>(() => moveLegacyVenues(initial.content));
  const [status, setStatus] = useState<InvitationStatus>(initial.status);
  const [tab, setTab] = useState<Tab>("details");
  const [openSection, setOpenSection] = useState<string | null>(null);
  const [save, setSave] = useState<SaveState>({ kind: "saved" });
  // Checklist is shown after a publish attempt and recomputed live as the host fixes things.
  const [showIssues, setShowIssues] = useState(false);
  const [serverIssues, setServerIssues] = useState<Issue[]>([]);
  const liveIssues = useMemo(() => publishIssues(content), [content]);
  const hasReception = [content.receptionName, content.receptionAddress, content.receptionMapUrl].some((v) => v?.trim()) || Boolean(content.receptionLocation);
  const [receptionOpen, setReceptionOpen] = useState(false);
  const showReception = hasReception || receptionOpen;
  const issues = showIssues ? (liveIssues.length > 0 ? liveIssues : serverIssues) : null;
  const [shareOpen, setShareOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // The editor renders only in the browser (see EditorLoader), so local storage is readable here.
  const [restore, setRestore] = useState<InvitationContent | null>(() => {
    const unsaved = readUnsaved(storageKey, initial);
    return unsaved ? moveLegacyVenues(unsaved) : null;
  });
  const [mobilePreview, setMobilePreview] = useState(false);

  const version = useRef(initial.version);
  const latest = useRef(content);
  const saving = useRef(false);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shareRef = useRef<HTMLDialogElement>(null);

  // ---------------------------------------------------------------- autosave

  const flush = useCallback(async (): Promise<boolean> => {
    if (timer.current) clearTimeout(timer.current);
    if (saving.current) return false;
    // Loops when new edits arrive while a save is in flight.
    while (dirty.current) {
      const snapshot = latest.current;
      const check = draftContentSchema.safeParse(snapshot);
      if (!check.success) {
        const issue = check.error.issues[0];
        setSave({ kind: "invalid", message: describeIssue(issue.path as (string | number)[], snapshot, issue.message).message });
        return false;
      }
      saving.current = true;
      setSave({ kind: "saving" });
      const result = await saveInvitation(id, version.current, snapshot);
      saving.current = false;
      if (!result.ok) {
        if (result.kind === "conflict") setSave({ kind: "conflict" });
        else if (result.kind === "invalid") {
          const [path, raw] = Object.entries(result.errors)[0] ?? ["/", result.message];
          setSave({ kind: "invalid", message: describeIssue(path, snapshot, raw).message });
        } else setSave({ kind: "error", message: result.message });
        return false;
      }
      version.current = result.version;
      if (latest.current === snapshot) {
        dirty.current = false;
        localStorage.removeItem(storageKey);
      }
    }
    setSave({ kind: "saved" });
    return true;
  }, [id, storageKey]);

  const update = useCallback(
    (fn: (c: InvitationContent) => InvitationContent) => {
      setContent((prev) => {
        const next = fn(prev);
        latest.current = next;
        return next;
      });
      dirty.current = true;
      setSave({ kind: "pending" });
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), 900);
    },
    [flush],
  );

  // Keep a local copy of unsaved edits so a reload or a dropped connection loses nothing.
  useEffect(() => {
    if (!dirty.current) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify({ baseVersion: version.current, content }));
    } catch {
      /* storage full or disabled */
    }
  }, [content, storageKey]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty.current || saving.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  // ---------------------------------------------------------------- preview

  const frameRef = useRef<HTMLIFrameElement>(null);
  const paneRef = useRef<HTMLDivElement>(null);
  const [device, setDevice] = useState<"phone" | "desktop">("phone");
  const [paneWidth, setPaneWidth] = useState(600);
  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  const preview = useMemo(() => toPreview(content, initial.publicId, today), [content, initial.publicId, today]);

  const postPreview = useCallback(() => {
    frameRef.current?.contentWindow?.postMessage({ type: "gunita-preview", invitation: preview }, window.location.origin);
  }, [preview]);

  useEffect(() => {
    const t = setTimeout(postPreview, 150);
    return () => clearTimeout(t);
  }, [postPreview]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.data?.type === "gunita-preview-ready") postPreview();
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [postPreview]);

  useEffect(() => {
    const el = paneRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setPaneWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const scrollPreview = (sectionId: string) =>
    frameRef.current?.contentWindow?.postMessage({ type: "gunita-scroll", scrollTo: sectionId }, window.location.origin);

  const frameWidth = device === "phone" ? 390 : 1280;
  const scale = Math.min(1, (paneWidth - 32) / frameWidth);

  // ---------------------------------------------------------------- status changes

  async function publish() {
    setNotice(null);
    setServerIssues([]);
    if (publishIssues(latest.current).length > 0) {
      setShowIssues(true);
      return;
    }
    setBusy("publish");
    const saved = await flush();
    if (!saved) {
      setBusy(null);
      setNotice("Save your latest changes first (see the message at the top).");
      return;
    }
    const result = await changeStatus(id, "publish");
    setBusy(null);
    if (!result.ok) {
      if (result.errors) {
        setServerIssues(Object.entries(result.errors).map(([path, raw]) => describeIssue(path, latest.current, raw)));
        setShowIssues(true);
      } else setNotice(result.message);
      return;
    }
    setShowIssues(false);
    setStatus(result.invitation.status);
    setShareOpen(true);
  }

  async function setTo(action: "unpublish" | "archive") {
    const message =
      action === "unpublish"
        ? "Unpublish? Guests opening the link will see “This invitation isn't available” until you publish again."
        : "Archive? The link stops working for guests. You can publish it again later.";
    if (!window.confirm(message)) return;
    setBusy(action);
    const result = await changeStatus(id, action);
    setBusy(null);
    if (result.ok) setStatus(result.invitation.status);
    else setNotice(result.message);
  }

  async function remove() {
    if (!window.confirm("Delete this invitation, its photos and all RSVPs? This cannot be undone.")) return;
    dirty.current = false;
    localStorage.removeItem(storageKey);
    await deleteInvitation(id);
  }

  useEffect(() => {
    const dialog = shareRef.current;
    if (!dialog) return;
    if (shareOpen && !dialog.open) dialog.showModal();
    if (!shareOpen && dialog.open) dialog.close();
  }, [shareOpen]);

  // ---------------------------------------------------------------- helpers

  const set = <K extends keyof InvitationContent>(key: K, value: InvitationContent[K]) =>
    update((c) => ({ ...c, [key]: value }));
  const setRsvp = (p: Partial<InvitationContent["rsvp"]>) => update((c) => ({ ...c, rsvp: { ...c.rsvp, ...p } }));
  const setSection = (sectionId: string, next: Section) =>
    update((c) => ({ ...c, sections: c.sections.map((s) => (s.id === sectionId ? next : s)) }));
  /** Uploads a photo into the invitation's photos (Photos tab) and returns its id. */
  const uploadToLibrary = async (file: File, alt: string): Promise<string> => {
    if (latest.current.photos.length >= MAX_PHOTOS) throw new Error(`You can have up to ${MAX_PHOTOS} photos. Delete one in the Photos tab first.`);
    const photo = await uploadPhoto(id, file, alt);
    update((c) => ({ ...c, photos: [...c.photos, photo] }));
    return photo.id;
  };
  /** Uploads a dress sample and attaches it to an attire group in one change, so edits made meanwhile are kept. */
  const addAttireSample = async (sectionId: string, groupId: string, file: File) => {
    if (content.photos.length >= MAX_PHOTOS) throw new Error(`You can have up to ${MAX_PHOTOS} photos. Delete one in the Photos tab first.`);
    const photo = await uploadPhoto(id, file, "Dress sample");
    update((c) => ({
      ...c,
      photos: [...c.photos, photo],
      sections: c.sections.map((s) =>
        s.id === sectionId && s.type === "attire"
          ? {
              ...s,
              content: {
                ...s.content,
                groups: s.content.groups.map((g) =>
                  g.id === groupId ? { ...g, photoId: undefined, photoIds: [...attirePhotoIds(g), photo.id].slice(0, 6) } : g,
                ),
              },
            }
          : s,
      ),
    }));
  };

  const saveLabel = (() => {
    switch (save.kind) {
      case "saved":
        return <span className="text-ink-soft">All changes saved</span>;
      case "pending":
      case "saving":
        return <span className="text-ink-soft">Saving…</span>;
      case "invalid":
        return <span className="text-amber-800">Not saved: {save.message}</span>;
      case "conflict":
        return (
          <span className="text-red-700">
            Changed in another tab.{" "}
            <button type="button" className="underline" onClick={() => window.location.reload()}>
              Reload
            </button>
          </span>
        );
      case "error":
        return (
          <span className="text-red-700">
            {save.message}{" "}
            <button type="button" className="underline" onClick={() => void flush()}>
              Retry
            </button>
          </span>
        );
    }
  })();

  // ---------------------------------------------------------------- render

  return (
    <div className="flex h-dvh flex-col bg-paper-warm" data-theme="asul">
      {/* Top bar */}
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-white px-4 py-3">
        <Link href="/dashboard" className="text-sm text-ink-soft hover:text-ink" aria-label="Back to dashboard">
          ← <Wordmark className="text-lg" />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{content.hostNames || "Untitled invitation"}</p>
          <p className="text-xs" role="status" aria-live="polite">
            <span className="mr-2 rounded-full bg-paper-warm px-2 py-0.5 text-ink">{STATUS_LABEL[status]}</span>
            {saveLabel}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setMobilePreview((v) => !v)}
          className="rounded-full border border-line px-4 py-2 text-sm lg:hidden"
        >
          {mobilePreview ? "Edit" : "Preview"}
        </button>
        <Link href={`/dashboard/invitations/${id}/rsvps`} className="hidden rounded-full px-3 py-2 text-sm hover:bg-paper-warm sm:inline">
          RSVPs
        </Link>
        <details className="relative">
          <summary className="cursor-pointer list-none rounded-full px-3 py-2 text-sm hover:bg-paper-warm [&::-webkit-details-marker]:hidden" aria-label="More actions">
            •••
          </summary>
          <div className="absolute right-0 z-20 mt-1 w-56 rounded-xl border border-line bg-white p-1.5 text-sm shadow-lg">
            <Link href={`/dashboard/invitations/${id}/rsvps`} className="block rounded-lg px-3 py-2 hover:bg-paper-warm sm:hidden">
              RSVPs
            </Link>
            {status === "published" ? (
              <button type="button" disabled={!!busy} onClick={() => setTo("unpublish")} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-paper-warm">
                Unpublish
              </button>
            ) : null}
            {status !== "archived" ? (
              <button type="button" disabled={!!busy} onClick={() => setTo("archive")} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-paper-warm">
                Archive
              </button>
            ) : null}
            <button type="button" onClick={remove} className="block w-full rounded-lg px-3 py-2 text-left text-red-700 hover:bg-red-50">
              Delete invitation
            </button>
          </div>
        </details>
        {status === "published" ? (
          <button type="button" onClick={() => setShareOpen(true)} className="rounded-full bg-ink px-5 py-2 text-sm font-semibold text-paper hover:opacity-90">
            Share
          </button>
        ) : (
          <button
            type="button"
            onClick={publish}
            disabled={busy === "publish"}
            className="rounded-full bg-ink px-5 py-2 text-sm font-semibold text-paper hover:opacity-90 disabled:opacity-60"
          >
            {busy === "publish" ? "Publishing…" : "Publish"}
          </button>
        )}
      </header>

      {restore ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">
          You have unsaved changes from a previous visit.
          <button
            type="button"
            className="rounded-full bg-amber-900 px-3 py-1 text-white"
            onClick={() => {
              const restored = restore;
              setRestore(null);
              update(() => restored);
            }}
          >
            Restore them
          </button>
          <button
            type="button"
            className="underline"
            onClick={() => {
              setRestore(null);
              localStorage.removeItem(storageKey);
            }}
          >
            Discard
          </button>
        </div>
      ) : null}

      {notice ? (
        <div role="alert" className="border-b border-red-200 bg-red-50 px-4 py-2 text-sm text-red-800">
          {notice}
        </div>
      ) : null}

      {showIssues && issues && issues.length === 0 && status !== "published" ? (
        <div role="status" className="flex items-center justify-between gap-3 border-b border-green-200 bg-green-50 px-4 py-3 text-sm text-green-900">
          <span>All set — your invitation is ready to publish.</span>
          <button type="button" onClick={publish} className="rounded-full bg-green-900 px-4 py-1.5 font-medium text-white">
            Publish now
          </button>
        </div>
      ) : null}

      {issues && issues.length > 0 ? (
        <div role="alert" className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-semibold">Almost ready — fill these in to publish:</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {issues.map((issue) => (
                  <li key={issue.message}>
                    <button
                      type="button"
                      className="text-left underline-offset-2 hover:underline"
                      onClick={() => {
                        setTab(issue.tab);
                        setMobilePreview(false);
                        if (issue.sectionId) setOpenSection(issue.sectionId);
                      }}
                    >
                      {issue.message}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <button type="button" className="text-amber-900 underline" onClick={() => setShowIssues(false)}>
              Close
            </button>
          </div>
        </div>
      ) : null}

      <div className="flex min-h-0 flex-1">
        {/* Form panel */}
        <div className={`relative min-h-0 w-full overflow-y-auto border-r border-line bg-paper lg:block lg:w-[30rem] lg:shrink-0 ${mobilePreview ? "hidden" : "block"}`}>
          <div role="tablist" aria-label="Editor sections" className="sticky top-0 z-10 flex border-b border-line bg-white">
            {TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                type="button"
                id={`tab-${t.id}`}
                aria-selected={tab === t.id}
                aria-controls={`panel-${t.id}`}
                onClick={() => setTab(t.id)}
                className="flex-1 border-b-2 border-transparent px-3 py-3 text-sm font-medium text-ink-soft aria-selected:border-ink aria-selected:text-ink"
              >
                {t.label}
              </button>
            ))}
          </div>

          <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="space-y-4 p-4 pb-24">
            {tab === "details" ? (
              <>
                <PdfImport invitationId={id} getContent={() => latest.current} onChange={update} />
                <SelectField label="Celebration type" value={content.eventType} options={EVENT_TYPE_OPTIONS} onChange={(v) => set("eventType", v)} />
                {content.eventType === "other" ? (
                  <TextField
                    label="Celebration name"
                    required
                    value={content.celebrationName}
                    placeholder="e.g. Housewarming, Lola Nena's 80th"
                    hint="Shown to guests above your names."
                    onChange={(v) => set("celebrationName", v)}
                  />
                ) : (
                  <TextField
                    label="Custom title (optional)"
                    value={content.celebrationName}
                    placeholder={defaultCelebrationLine(content.eventType, content.locale ?? "en")}
                    hint={`Shown above your names. Leave empty to use “${defaultCelebrationLine(content.eventType, content.locale ?? "en")}”.`}
                    onChange={(v) => set("celebrationName", v)}
                  />
                )}
                <TextField label="Host or couple names" required value={content.hostNames} placeholder="Ana & Ben" onChange={(v) => set("hostNames", v)} />
                <TextArea label="Welcome message" value={content.welcomeMessage} onChange={(v) => set("welcomeMessage", v)} hint="Shown under the names on the cover." />
                <div className="grid grid-cols-2 gap-3">
                  <DateTimeField label="Date" type="date" required value={content.eventDate} onChange={(v) => set("eventDate", v)} className="col-span-2 sm:col-span-1" />
                  <DateTimeField label="Starts" type="time" required value={content.startTime} onChange={(v) => set("startTime", v)} />
                  <DateTimeField label="Ends" type="time" value={content.endTime} onChange={(v) => set("endTime", v)} />
                </div>
                <SelectField
                  label="Timezone"
                  hint="Guests see times in this timezone wherever they are."
                  value={content.timezone ?? "Asia/Manila"}
                  options={timezones(content.timezone ?? "Asia/Manila").map((z) => ({ value: z, label: z.replace(/_/g, " ") }))}
                  onChange={(v) => set("timezone", v)}
                />
                <fieldset className="space-y-3 rounded-xl border border-line bg-white p-4">
                  <legend className="px-1 text-sm font-semibold">Venue{hasReception ? ` · ${content.venueLabel?.trim() || "Ceremony"}` : ""}</legend>
                  {hasReception ? (
                    <TextField label="Label" value={content.venueLabel} placeholder="Ceremony" onChange={(v) => set("venueLabel", v || undefined)} />
                  ) : null}
                  <TextField label="Venue name" value={content.venueName} placeholder="St. Peter the Martyr Parish Church" onChange={(v) => set("venueName", v)} />
                  <TextField label="Full address" value={content.venueAddress} placeholder="Poblacion, Sual, Pangasinan" onChange={(v) => set("venueAddress", v)} />
                  <GoogleMapsLinkField
                    value={{ mapUrl: content.mapUrl, location: content.venueLocation }}
                    required={content.showAddress ?? true}
                    mapLabel="Venue location"
                    onChange={({ mapUrl, location }) => update((c) => ({ ...c, mapUrl: mapUrl ?? "", venueLocation: location }))}
                  />
                  <PhotoPicker
                    label="Venue photo (optional)"
                    hint="Shown with the venue in the Location section."
                    value={content.venuePhotoId}
                    photos={content.photos}
                    upload={uploadToLibrary}
                    alt={content.venueName?.trim() || "Venue"}
                    onChange={(photoId) => set("venuePhotoId", photoId)}
                  />
                </fieldset>
                {showReception ? (
                  <fieldset className="space-y-3 rounded-xl border border-line bg-white p-4">
                    <legend className="px-1 text-sm font-semibold">Reception</legend>
                    <TextField label="Label" value={content.receptionLabel} placeholder="Reception" onChange={(v) => set("receptionLabel", v || undefined)} />
                    <TextField label="Reception venue name" value={content.receptionName} placeholder="Bilay Balai" onChange={(v) => set("receptionName", v || undefined)} />
                    <TextField label="Full address" value={content.receptionAddress} placeholder="Sual, Pangasinan" onChange={(v) => set("receptionAddress", v || undefined)} />
                    <GoogleMapsLinkField
                      value={{ mapUrl: content.receptionMapUrl, location: content.receptionLocation }}
                      required
                      mapLabel="Reception location"
                      onChange={({ mapUrl, location }) => update((c) => ({ ...c, receptionMapUrl: mapUrl ?? "", receptionLocation: location }))}
                    />
                    <PhotoPicker
                      label="Reception photo (optional)"
                      hint="Shown with the reception in the Location section."
                      value={content.receptionPhotoId}
                      photos={content.photos}
                      upload={uploadToLibrary}
                      alt={content.receptionName?.trim() || "Reception"}
                      onChange={(photoId) => set("receptionPhotoId", photoId)}
                    />
                    <p className="text-xs text-ink-soft">Guests see both places on one map, with the driving route from the venue to the reception.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setReceptionOpen(false);
                        update((c) => ({
                          ...c,
                          receptionLabel: undefined,
                          receptionName: undefined,
                          receptionAddress: undefined,
                          receptionMapUrl: "",
                          receptionLocation: undefined,
                          receptionPhotoId: undefined,
                        }));
                      }}
                      className="text-xs text-red-700 hover:underline"
                    >
                      Remove reception
                    </button>
                  </fieldset>
                ) : (
                  <button
                    type="button"
                    onClick={() => setReceptionOpen(true)}
                    className="w-full rounded-xl border border-dashed border-line px-4 py-3 text-left text-sm font-medium hover:border-ink"
                  >
                    + Add reception venue <span className="font-normal text-ink-soft">(if it&apos;s at a different place)</span>
                  </button>
                )}
                <Toggle
                  label="Show the full address and map to guests"
                  hint="Turn off to show only the venue name (e.g. for a private home). The map, pin and map link are hidden too."
                  checked={content.showAddress ?? true}
                  onChange={(v) => set("showAddress", v)}
                />

                <fieldset>
                  <legend className="text-sm font-medium">Theme</legend>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {THEME_IDS.map((id) => {
                      const theme = THEME_INFO[id];
                      const c = theme.colors;
                      return (
                        <label
                          key={id}
                          className="cursor-pointer rounded-xl border border-line bg-white p-1.5 text-left text-sm has-[:checked]:border-ink has-[:checked]:ring-1 has-[:checked]:ring-ink has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--focus)]"
                        >
                          <input type="radio" name="theme" className="sr-only" checked={content.theme === id} onChange={() => set("theme", id)} />
                          {/* Mini preview: paper, arch in the accent, text in ink */}
                          <span aria-hidden className="flex h-16 items-end gap-2 overflow-hidden rounded-lg px-2.5 pt-2" style={{ background: c.paperWarm }}>
                            <span className="h-11 w-8 rounded-t-full" style={{ background: c.accent }} />
                            <span className="mb-2 flex flex-col">
                              <span className="font-display text-xl leading-none" style={{ color: c.ink }}>
                                Aa
                              </span>
                              <span className="mt-1 h-1 w-8 rounded-full" style={{ background: c.inkSoft, opacity: 0.5 }} />
                            </span>
                          </span>
                          <span className="mt-1.5 block px-0.5 font-medium">
                            {theme.name}
                            {theme.dark ? <span className="ml-1 text-xs font-normal text-ink-soft">· dark</span> : null}
                          </span>
                          <span className="block px-0.5 text-xs text-ink-soft">{theme.description}</span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
                <SelectField
                  label="Language for guest buttons and labels"
                  hint="Your own text is shown exactly as you write it."
                  value={content.locale ?? "en"}
                  options={[
                    { value: "en", label: "English" },
                    { value: "fil", label: "Filipino" },
                  ]}
                  onChange={(v) => set("locale", v)}
                />
              </>
            ) : null}

            {tab === "photos" ? <PhotosPanel invitationId={id} content={content} onChange={update} /> : null}

            {tab === "rsvp" ? (
              <>
                <Toggle label="Collect RSVPs" hint="Guests answer without an account." checked={content.rsvp.enabled} onChange={(v) => setRsvp({ enabled: v })} />
                <DateTimeField
                  label="RSVP deadline"
                  type="date"
                  hint="The form closes at the end of this day (event timezone)."
                  value={content.rsvp.deadline}
                  onChange={(v) => setRsvp({ deadline: v })}
                />
                <Toggle
                  label="Only guests on my list can RSVP"
                  hint="Anyone else is told their name isn't on the guest list."
                  checked={content.rsvp.guestListOnly ?? false}
                  onChange={(v) => setRsvp({ guestListOnly: v })}
                />
                {content.rsvp.guestListOnly ? (
                  <p className="text-sm text-ink-soft">
                    Each guest can bring the number of people you set in your{" "}
                    <Link href={`/dashboard/invitations/${id}/guests`} className="underline">
                      guest list
                    </Link>
                    . Until you add names there, nobody can RSVP.
                  </p>
                ) : (
                  <SelectField
                    label="Most people per response"
                    hint="Including the guest answering. To set a number for each guest, use a guest list."
                    value={String(content.rsvp.partySizeLimit ?? 2)}
                    options={Array.from({ length: 20 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))}
                    onChange={(v) => setRsvp({ partySizeLimit: Number(v) })}
                  />
                )}
                <Toggle label="Ask for an email or phone number" checked={content.rsvp.askContact ?? false} onChange={(v) => setRsvp({ askContact: v })} />
                <Toggle label="Allow a message or dietary note" checked={content.rsvp.askMessage ?? true} onChange={(v) => setRsvp({ askMessage: v })} />
                <p className="text-sm text-ink-soft">
                  Only you can see responses.{" "}
                  <Link href={`/dashboard/invitations/${id}/rsvps`} className="underline">
                    View RSVPs
                  </Link>
                  {" · "}
                  <Link href={`/dashboard/invitations/${id}/guests`} className="underline">
                    Guest list
                  </Link>
                </p>
              </>
            ) : null}

            {tab === "sections" ? (
              <>
                <p className="text-sm text-ink-soft">Reorder, hide or edit each part of your invitation. Hidden and empty sections are not shown to guests.</p>
                <ol className="space-y-2">
                  {content.sections.map((section, index) => {
                    const open = openSection === section.id;
                    return (
                      <li key={section.id} className={`rounded-xl border bg-white ${open ? "border-ink" : "border-line"}`}>
                        <div className="flex items-center gap-2 p-3">
                          <button
                            type="button"
                            aria-expanded={open}
                            aria-controls={`sec-${section.id}`}
                            onClick={() => {
                              setOpenSection(open ? null : section.id);
                              if (!open) scrollPreview(section.id);
                            }}
                            className="min-w-0 flex-1 text-left"
                          >
                            <span className={`block truncate font-medium ${section.isVisible ? "" : "text-ink-soft line-through"}`}>
                              {section.title || "Untitled section"}
                            </span>
                            <span className="text-xs text-ink-soft">{section.isVisible ? "Shown" : "Hidden"} · click to edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setSection(section.id, { ...section, isVisible: !section.isVisible })}
                            className="rounded-full border border-line px-3 py-1 text-xs hover:bg-paper-warm"
                            aria-label={`${section.isVisible ? "Hide" : "Show"} ${section.title}`}
                          >
                            {section.isVisible ? "Hide" : "Show"}
                          </button>
                          <ItemControls
                            index={index}
                            count={content.sections.length}
                            name={section.title}
                            onMove={(a, b) => update((c) => ({ ...c, sections: move(c.sections, a, b) }))}
                          />
                        </div>
                        {open ? (
                          <div id={`sec-${section.id}`} className="space-y-4 border-t border-line p-3">
                            <div className="grid gap-3 sm:grid-cols-2">
                              <TextField label="Section title" required value={section.title} onChange={(v) => setSection(section.id, { ...section, title: v })} hint="Also used in the guest menu." />
                              <PhotoSelect
                                label="Section photo"
                                value={section.heroPhotoId}
                                photos={content.photos}
                                emptyLabel="None"
                                onChange={(photoId) => setSection(section.id, { ...section, heroPhotoId: photoId })}
                              />
                            </div>
                            <SectionContentEditor
                              section={section}
                              ctx={{
                                photos: content.photos,
                                eventDate: content.eventDate,
                                addAttireSample: (groupId, file) => addAttireSample(section.id, groupId, file),
                                upload: uploadToLibrary,
                              }}
                              onChange={(next) => setSection(section.id, next)}
                            />
                            <div className="border-t border-line pt-3 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  if (!window.confirm(`Delete the “${section.title || "Untitled"}” section? Its content will be removed (photos stay in the Photos tab).`)) return;
                                  setOpenSection(null);
                                  update((c) => ({ ...c, sections: c.sections.filter((s) => s.id !== section.id) }));
                                }}
                                className="text-sm text-red-700 hover:underline"
                              >
                                Delete section
                              </button>
                            </div>
                          </div>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
                <AddSectionMenu
                  existing={content.sections.map((s) => s.type)}
                  full={content.sections.length >= 20}
                  onAdd={(type) => {
                    const section = newSection(type);
                    update((c) => ({ ...c, sections: [...c.sections, section] }));
                    setOpenSection(section.id);
                  }}
                />
              </>
            ) : null}
          </div>
        </div>

        {/* Live preview */}
        <div ref={paneRef} className={`min-h-0 flex-1 flex-col overflow-hidden lg:flex ${mobilePreview ? "flex" : "hidden"}`}>
          <div className="flex items-center justify-center gap-1 border-b border-line bg-white py-2 text-sm">
            <span className="mr-2 text-ink-soft">Preview</span>
            {(["phone", "desktop"] as const).map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={device === d}
                onClick={() => setDevice(d)}
                className="rounded-full px-3 py-1 capitalize aria-pressed:bg-ink aria-pressed:text-paper"
              >
                {d}
              </button>
            ))}
            {status === "published" ? (
              <a href={publicUrl} target="_blank" rel="noopener noreferrer" className="ml-3 underline">
                Open live page ↗
              </a>
            ) : null}
          </div>
          <div className="flex min-h-0 flex-1 justify-center overflow-hidden p-4">
            <div style={{ width: frameWidth * scale, height: "100%" }} className="relative">
              <iframe
                ref={frameRef}
                title="Invitation preview"
                src="/editor-preview"
                onLoad={postPreview}
                className="absolute top-0 left-0 origin-top-left rounded-xl border border-line bg-white shadow-sm"
                style={{ width: frameWidth, height: `${100 / scale}%`, transform: `scale(${scale})` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Publish success / share dialog */}
      <dialog
        ref={shareRef}
        onClose={() => setShareOpen(false)}
        className="m-auto w-[min(34rem,calc(100vw-2rem))] rounded-2xl p-0 backdrop:bg-black/50"
        aria-labelledby="share-title"
      >
        <div className="p-6 sm:p-8">
          <h2 id="share-title" className="font-display text-3xl">
            Your invitation is live
          </h2>
          <p className="mt-2 text-ink-soft">
            Send this link to your guests by Messenger, Viber, email or text. They don&apos;t need an account. The link
            stays the same when you edit.
          </p>
          <div className="mt-5">
            <ShareLink url={publicUrl} title={content.hostNames} />
          </div>
          <div className="mt-2 flex flex-wrap justify-between gap-3">
            <a href={publicUrl} target="_blank" rel="noopener noreferrer" className="text-sm underline">
              Open the invitation ↗
            </a>
            <button type="button" onClick={() => setShareOpen(false)} className="rounded-full border border-line px-5 py-2 text-sm">
              Done
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}

/** "Add section": the section types a host can add; Welcome, Location and Thank You only once. */
function AddSectionMenu({ existing, full, onAdd }: { existing: SectionType[]; full: boolean; onAdd: (type: SectionType) => void }) {
  const [open, setOpen] = useState(false);
  const options = ADDABLE_SECTIONS.filter((o) => !o.single || !existing.includes(o.type));
  if (full) return <p className="text-xs text-ink-soft">You have the most sections an invitation can have (20). Delete one to add another.</p>;
  return (
    <div className="rounded-xl border border-dashed border-line">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="w-full px-4 py-3 text-left text-sm font-medium hover:bg-paper-warm"
      >
        + Add section
      </button>
      {open ? (
        <ul className="grid gap-2 border-t border-line p-3 sm:grid-cols-2">
          {options.map((o) => (
            <li key={o.type}>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onAdd(o.type);
                }}
                className="h-full w-full rounded-lg border border-line bg-white px-3 py-2 text-left hover:border-ink"
              >
                <span className="block text-sm font-medium">{o.type === "text" ? "Text & photos" : o.title}</span>
                <span className="block text-xs text-ink-soft">{o.hint}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
