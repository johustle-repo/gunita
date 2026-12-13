"use client";

import type { Photo, Section, SectionOf } from "@/lib/invitation/schema";
import { itemId } from "@/lib/invitation/template";
import { AddButton, DateTimeField, ItemControls, SelectField, TextArea, TextField, Toggle, UrlField, move } from "./fields";

type Update<T extends Section["type"]> = (content: SectionOf<T>["content"]) => void;
type Ctx = { photos: Photo[]; eventDate?: string };

const card = "rounded-xl border border-line bg-white p-4";

function PhotoSelect({
  label,
  value,
  photos,
  onChange,
  emptyLabel = "None",
}: {
  label: string;
  value: string | undefined;
  photos: Photo[];
  onChange: (id: string | undefined) => void;
  emptyLabel?: string;
}) {
  return (
    <SelectField
      label={label}
      value={value ?? ""}
      options={[{ value: "", label: emptyLabel }, ...photos.map((p, i) => ({ value: p.id, label: p.alt || `Photo ${i + 1}` }))]}
      onChange={(v) => onChange(v || undefined)}
      hint={photos.length === 0 ? "Upload photos in the Photos tab first." : undefined}
    />
  );
}

export { PhotoSelect };

// ------------------------------------------------------------------ schedule

function ScheduleEditor({ section, update, ctx }: { section: SectionOf<"schedule">; update: Update<"schedule">; ctx: Ctx }) {
  const items = section.content.items;
  const set = (next: typeof items) => update({ items: next });
  const patch = (i: number, p: Partial<(typeof items)[number]>) => set(items.map((it, j) => (j === i ? { ...it, ...p } : it)));
  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <div key={item.id} className={card}>
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-semibold">{item.label || `Event ${i + 1}`}</p>
            <ItemControls index={i} count={items.length} name={item.label || `event ${i + 1}`} onMove={(a, b) => set(move(items, a, b))} onRemove={() => set(items.filter((_, j) => j !== i))} />
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-[5rem_1fr]">
            <TextField label="Icon" value={item.icon} maxLength={16} placeholder="💍" onChange={(v) => patch(i, { icon: v || undefined })} />
            <TextField label="Name" required value={item.label} onChange={(v) => patch(i, { label: v })} placeholder="Ceremony" />
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <DateTimeField label="Date" type="date" required value={item.date} onChange={(v) => v && patch(i, { date: v })} />
            <DateTimeField label="Starts" type="time" required value={item.startTime} onChange={(v) => v && patch(i, { startTime: v })} />
            <DateTimeField label="Ends" type="time" value={item.endTime} onChange={(v) => patch(i, { endTime: v })} />
          </div>
          <TextArea className="mt-3" label="Description" value={item.description} onChange={(v) => patch(i, { description: v })} />
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <TextField label="Venue" value={item.venueName} onChange={(v) => patch(i, { venueName: v })} />
            <TextField label="Address" value={item.address} onChange={(v) => patch(i, { address: v })} />
            <UrlField label="Directions link" value={item.directionsUrl} onChange={(v) => patch(i, { directionsUrl: v })} hint="e.g. a Google Maps or Waze link" />
            <UrlField label="Where to stay link" value={item.lodgingUrl} onChange={(v) => patch(i, { lodgingUrl: v })} hint="Optional: hotels nearby" />
          </div>
        </div>
      ))}
      <AddButton
        onClick={() =>
          set([...items, { id: itemId("e"), label: "", date: ctx.eventDate ?? new Date().toISOString().slice(0, 10), startTime: "15:00" }])
        }
      >
        Add event
      </AddButton>
    </div>
  );
}

// ------------------------------------------------------------------ entourage

function EntourageEditor({ section, update }: { section: SectionOf<"entourage">; update: Update<"entourage"> }) {
  const groups = section.content.groups;
  const set = (next: typeof groups) => update({ groups: next });
  const patch = (i: number, p: Partial<(typeof groups)[number]>) => set(groups.map((g, j) => (j === i ? { ...g, ...p } : g)));
  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-soft">
        “Pairs” shows two names on one line (e.g. Ninong &amp; Ninang), with an optional role in the middle such as Candle,
        Veil or Cord. “Half width” groups sit side by side on wide screens.
      </p>
      {groups.map((group, i) => {
        const rows = group.rows;
        const setRows = (next: typeof rows) => patch(i, { rows: next });
        const patchRow = (r: number, p: Partial<(typeof rows)[number]>) => setRows(rows.map((row, k) => (k === r ? { ...row, ...p } : row)));
        return (
          <div key={group.id} className={card}>
            <div className="flex items-start justify-between gap-2">
              <TextField className="flex-1" label="Group title" required value={group.title} onChange={(v) => patch(i, { title: v })} />
              <ItemControls index={i} count={groups.length} name={group.title || `group ${i + 1}`} onMove={(a, b) => set(move(groups, a, b))} onRemove={() => set(groups.filter((_, j) => j !== i))} />
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <SelectField
                label="Layout"
                value={group.layout}
                options={[
                  { value: "list", label: "One name per line" },
                  { value: "pairs", label: "Pairs (name · role · name)" },
                ]}
                onChange={(v) => patch(i, { layout: v })}
              />
              <SelectField
                label="Width"
                value={group.width ?? "full"}
                options={[
                  { value: "full", label: "Full width" },
                  { value: "half", label: "Half width" },
                ]}
                onChange={(v) => patch(i, { width: v })}
              />
            </div>
            <ul className="mt-3 space-y-2">
              {rows.map((row, r) => (
                <li key={row.id} className="flex items-end gap-2">
                  {group.layout === "pairs" ? (
                    <div className="grid flex-1 grid-cols-[1fr_6rem_1fr] gap-2">
                      <TextField label="Name" value={row.left} onChange={(v) => patchRow(r, { left: v })} />
                      <TextField label="Role" value={row.label} onChange={(v) => patchRow(r, { label: v })} placeholder="optional" />
                      <TextField label="Name" value={row.right} onChange={(v) => patchRow(r, { right: v })} />
                    </div>
                  ) : (
                    <TextField className="flex-1" label={`Name ${r + 1}`} value={row.left} onChange={(v) => patchRow(r, { left: v })} />
                  )}
                  <div className="pb-1">
                    <ItemControls index={r} count={rows.length} name={`row ${r + 1}`} onMove={(a, b) => setRows(move(rows, a, b))} onRemove={() => setRows(rows.filter((_, k) => k !== r))} />
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-3">
              <AddButton onClick={() => setRows([...rows, { id: itemId("r") }])}>{group.layout === "pairs" ? "Add pair" : "Add name"}</AddButton>
            </div>
          </div>
        );
      })}
      <AddButton onClick={() => set([...groups, { id: itemId("g"), title: "", layout: "list", width: "full", rows: [{ id: itemId("r") }] }])}>
        Add group
      </AddButton>
    </div>
  );
}

// ------------------------------------------------------------------ attire

function AttireEditor({ section, update, ctx }: { section: SectionOf<"attire">; update: Update<"attire">; ctx: Ctx }) {
  const { intro, groups } = section.content;
  const setGroups = (next: typeof groups) => update({ intro, groups: next });
  const patch = (i: number, p: Partial<(typeof groups)[number]>) => setGroups(groups.map((g, j) => (j === i ? { ...g, ...p } : g)));
  return (
    <div className="space-y-3">
      <TextArea label="Introduction" value={intro} onChange={(v) => update({ intro: v, groups })} />
      {groups.map((group, i) => (
        <div key={group.id} className={card}>
          <div className="flex items-start justify-between gap-2">
            <TextField className="flex-1" label="Who it's for" required value={group.label} placeholder="Guests" onChange={(v) => patch(i, { label: v })} />
            <ItemControls index={i} count={groups.length} name={group.label || `attire group ${i + 1}`} onMove={(a, b) => setGroups(move(groups, a, b))} onRemove={() => setGroups(groups.filter((_, j) => j !== i))} />
          </div>
          <TextField className="mt-3" label="Dress code" value={group.dressCode} placeholder="Semi-formal" onChange={(v) => patch(i, { dressCode: v })} />
          <TextArea className="mt-3" label="Note" rows={2} value={group.note} onChange={(v) => patch(i, { note: v })} />
          <p className="mt-3 text-sm font-medium">Colors</p>
          <ul className="mt-1 space-y-2">
            {group.colors.map((color, c) => (
              <li key={c} className="flex items-end gap-2">
                <label className="sr-only" htmlFor={`${group.id}-c${c}`}>
                  Color {c + 1}
                </label>
                <input
                  id={`${group.id}-c${c}`}
                  type="color"
                  value={color.hex}
                  onChange={(e) => patch(i, { colors: group.colors.map((x, k) => (k === c ? { ...x, hex: e.target.value } : x)) })}
                  className="mb-0.5 h-10 w-12 cursor-pointer rounded-md border border-line bg-white p-1"
                />
                <TextField
                  className="flex-1"
                  label={`Color ${c + 1} name`}
                  required
                  value={color.name}
                  placeholder="Dusty blue"
                  onChange={(v) => patch(i, { colors: group.colors.map((x, k) => (k === c ? { ...x, name: v } : x)) })}
                />
                <div className="pb-1">
                  <ItemControls index={c} count={group.colors.length} name={color.name || `color ${c + 1}`} onMove={(a, b) => patch(i, { colors: move(group.colors, a, b) })} onRemove={() => patch(i, { colors: group.colors.filter((_, k) => k !== c) })} />
                </div>
              </li>
            ))}
          </ul>
          {group.colors.length < 12 ? (
            <div className="mt-2">
              <AddButton onClick={() => patch(i, { colors: [...group.colors, { name: "", hex: "#a7b8cc" }] })}>Add color</AddButton>
            </div>
          ) : null}
          <div className="mt-3">
            <PhotoSelect label="Reference image" value={group.photoId} photos={ctx.photos} onChange={(id) => patch(i, { photoId: id })} />
          </div>
        </div>
      ))}
      <AddButton onClick={() => setGroups([...groups, { id: itemId("a"), label: "", colors: [] }])}>Add attire group</AddButton>
    </div>
  );
}

// ------------------------------------------------------------------ faq

function FaqEditor({ section, update }: { section: SectionOf<"faq">; update: Update<"faq"> }) {
  const items = section.content.items;
  const set = (next: typeof items) => update({ items: next });
  const patch = (i: number, p: Partial<(typeof items)[number]>) => set(items.map((it, j) => (j === i ? { ...it, ...p } : it)));
  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-soft">Short notes for guests: RSVP deadline, parking, arrival, guest policy, who to contact.</p>
      {items.map((item, i) => (
        <div key={item.id} className={card}>
          <div className="flex items-start gap-2">
            <TextField className="w-20" label="Icon" maxLength={16} value={item.icon} placeholder="🚗" onChange={(v) => patch(i, { icon: v || undefined })} />
            <TextField className="flex-1" label="Question (optional)" value={item.question} onChange={(v) => patch(i, { question: v })} />
            <div className="pt-6">
              <ItemControls index={i} count={items.length} name={`note ${i + 1}`} onMove={(a, b) => set(move(items, a, b))} onRemove={() => set(items.filter((_, j) => j !== i))} />
            </div>
          </div>
          <TextArea className="mt-3" label="Text" required rows={2} value={item.answer} onChange={(v) => patch(i, { answer: v })} />
        </div>
      ))}
      <AddButton onClick={() => set([...items, { id: itemId("f"), answer: "" }])}>Add note</AddButton>
    </div>
  );
}

// ------------------------------------------------------------------ simple sections

function MapEditor({ section, update, ctx }: { section: SectionOf<"map">; update: Update<"map">; ctx: Ctx }) {
  const c = section.content;
  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-soft">The venue name, address and map pin come from the Details tab.</p>
      <Toggle
        label="Show the OpenStreetMap map"
        hint="Needs a map pin in Details. Direction buttons are shown either way."
        checked={c.showMap ?? true}
        onChange={(v) => update({ ...c, showMap: v })}
      />
      <TextArea label="Directions note" value={c.note} onChange={(v) => update({ ...c, note: v })} />
      <PhotoSelect label="Map image" value={c.mapPhotoId} photos={ctx.photos} onChange={(id) => update({ ...c, mapPhotoId: id })} />
      <UrlField label="Directions link" value={c.directionsUrl} onChange={(v) => update({ ...c, directionsUrl: v })} hint="Defaults to the map link in Details" />
    </div>
  );
}

function GiftEditor({ section, update }: { section: SectionOf<"gift">; update: Update<"gift"> }) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-soft">Optional and fully hideable. Gunita never asks guests for payment.</p>
      <TextArea label="Message" rows={4} value={section.content.message} onChange={(v) => update({ message: v })} />
    </div>
  );
}

function ClosingEditor({ section, update }: { section: SectionOf<"closing">; update: Update<"closing"> }) {
  const c = section.content;
  return (
    <div className="space-y-3">
      <TextArea label="Message" value={c.message} onChange={(v) => update({ ...c, message: v })} />
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField label="Sign-off" value={c.signoff} placeholder="With love," onChange={(v) => update({ ...c, signoff: v })} />
        <TextField label="Names (shown in script)" value={c.names} onChange={(v) => update({ ...c, names: v })} />
      </div>
      <Toggle label="Show ornament" checked={c.ornament ?? true} onChange={(v) => update({ ...c, ornament: v })} />
    </div>
  );
}

/** Content editor for one section, chosen by its type. */
export function SectionContentEditor({ section, onChange, ctx }: { section: Section; onChange: (s: Section) => void; ctx: Ctx }) {
  switch (section.type) {
    case "welcome":
      return <p className="text-sm text-ink-soft">Shows the date, venue, countdown and RSVP button from the Details and RSVP tabs.</p>;
    case "schedule":
      return <ScheduleEditor section={section} ctx={ctx} update={(content) => onChange({ ...section, content })} />;
    case "entourage":
      return <EntourageEditor section={section} update={(content) => onChange({ ...section, content })} />;
    case "attire":
      return <AttireEditor section={section} ctx={ctx} update={(content) => onChange({ ...section, content })} />;
    case "faq":
      return <FaqEditor section={section} update={(content) => onChange({ ...section, content })} />;
    case "map":
      return <MapEditor section={section} ctx={ctx} update={(content) => onChange({ ...section, content })} />;
    case "gift":
      return <GiftEditor section={section} update={(content) => onChange({ ...section, content })} />;
    case "closing":
      return <ClosingEditor section={section} update={(content) => onChange({ ...section, content })} />;
  }
}
