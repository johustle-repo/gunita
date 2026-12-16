/**
 * End-to-end tests against the real PHP API + MariaDB running in Docker.
 *   docker compose up -d && npm run test:api
 */
import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { demoInvitation } from "@/lib/invitation/demo";
import { newInvitationContent } from "@/lib/invitation/template";
import { publicInvitationSchema } from "@/lib/invitation/schema";

const API = process.env.GUNITA_API_URL ?? "http://localhost:8080";
const SECRET = process.env.GUNITA_API_SECRET ?? "dev-secret";
const MAILPIT = process.env.MAILPIT_URL ?? "http://localhost:8025";

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

async function call(path: string, init: { method?: string; body?: unknown; session?: string; secret?: string | null; form?: FormData } = {}) {
  const headers: Record<string, string> = {};
  if (init.secret !== null) headers["x-gunita-key"] = init.secret ?? SECRET;
  if (init.session) headers["x-gunita-session"] = init.session;
  let body: BodyInit | undefined;
  if (init.form) body = init.form;
  else if (init.body !== undefined) {
    headers["content-type"] = "application/json";
    body = JSON.stringify(init.body);
  }
  const res = await fetch(API + path, { method: init.method ?? "GET", headers, body });
  const text = await res.text();
  return { status: res.status, json: (text ? JSON.parse(text) : {}) as Json };
}

/** Creates an account through the sign-up flow and returns a session token. */
async function signUp(email: string, displayName = "Test Host"): Promise<string> {
  const requested = await call("/v1/auth/request-link", {
    method: "POST",
    body: { email, intent: "signup", displayName, clientIp: testIp() },
  });
  expect(requested.status).toBe(202);
  const token = await tokenFromMail(email);
  const verified = await call("/v1/auth/verify", { method: "POST", body: { token } });
  expect(verified.status).toBe(200);
  return verified.json.sessionToken as string;
}

async function mailFor(email: string): Promise<{ Subject: string; Text: string }[]> {
  const search = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`);
  const { messages } = (await search.json()) as { messages: { ID: string }[] };
  return Promise.all(messages.map(async (m) => (await fetch(`${MAILPIT}/api/v1/message/${m.ID}`)).json()));
}

async function tokenFromMail(email: string): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt++) {
    const search = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`);
    const { messages } = (await search.json()) as { messages: { ID: string }[] };
    if (messages.length > 0) {
      const message = (await (await fetch(`${MAILPIT}/api/v1/message/${messages[0].ID}`)).json()) as { Text: string };
      const match = message.Text.match(/token=([A-Za-z0-9_-]{43})/);
      if (match) return match[1];
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`No magic link email for ${email}`);
}

/** A complete, publishable document based on the demo (without demo photos). */
function publishableContent(overrides: Json = {}): Json {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { publicId, photos, coverPhotoId, ...rest } = structuredClone(demoInvitation);
  const sections = rest.sections.map((s) => ({ ...s, heroPhotoId: undefined }));
  const map = sections.find((s) => s.type === "map");
  if (map && map.type === "map") map.content = { ...map.content, mapPhotoId: undefined };
  return { ...rest, sections, photos: [], showAddress: true, rsvp: { ...rest.rsvp, deadline: "2099-01-01" }, ...overrides };
}

/** Names for everyone in the party except the guest. */
const companionsFor = (partySize: number) => Array.from({ length: Math.max(0, partySize - 1) }, (_, i) => `Companion ${i + 1}`);

/** A fresh test IP (198.18.0.0/15 is reserved for testing). */
const testIp = () => `198.18.${Math.floor(Math.random() * 256)}.${Math.floor(Math.random() * 256)}`;
const unique = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

let hostA: string;
let hostB: string;

beforeAll(async () => {
  const health = await call("/v1/health").catch(() => null);
  if (!health || health.status !== 200) throw new Error(`API not reachable at ${API}. Run: docker compose up -d`);
  hostA = await signUp(`host-a-${unique()}@test.local`);
  hostB = await signUp(`host-b-${unique()}@test.local`);
});

describe("API access", () => {
  it("rejects requests without the shared secret", async () => {
    expect((await call("/v1/health", { secret: null })).status).toBe(401);
    expect((await call("/v1/health", { secret: "wrong" })).status).toBe(401);
  });

  it("requires a session for host endpoints", async () => {
    expect((await call("/v1/invitations")).status).toBe(401);
    expect((await call("/v1/invitations", { session: "nope" })).status).toBe(401);
  });
});

describe("magic link", () => {
  it("creates an account with the name from the sign-up form", async () => {
    const email = `new-${unique()}@test.local`;
    const session = await signUp(email, "Ana Reyes");
    const me = await call("/v1/me", { session });
    expect(me.json.user).toEqual({ email, displayName: "Ana Reyes" });
  });

  it("requires a name to sign up", async () => {
    const res = await call("/v1/auth/request-link", { method: "POST", body: { email: `x-${unique()}@test.local`, intent: "signup", clientIp: testIp() } });
    expect(res.status).toBe(422);
  });

  it("signing in with an unknown email sends a 'no account' email and creates nothing", async () => {
    const email = `nobody-${unique()}@test.local`;
    const res = await call("/v1/auth/request-link", { method: "POST", body: { email, intent: "signin", clientIp: testIp() } });
    expect(res.status).toBe(202); // same answer as for a real account
    let mails: { Subject: string; Text: string }[] = [];
    for (let i = 0; i < 20 && mails.length === 0; i++) {
      mails = await mailFor(email);
      if (mails.length === 0) await new Promise((r) => setTimeout(r, 250));
    }
    expect(mails[0].Subject).toMatch(/No Gunita account/);
    expect(mails[0].Text).toContain("/sign-up?email=");
    expect(mails[0].Text).not.toMatch(/token=/);
  });

  it("signing up again with an existing email just signs in (no duplicate account)", async () => {
    const email = `again-${unique()}@test.local`;
    const first = await signUp(email, "First Name");
    const second = await signUp(email, "Other Name");
    expect((await call("/v1/me", { session: second })).json.user.displayName).toBe("First Name");
    expect((await call("/v1/me", { session: first })).status).toBe(200);
  });

  it("works once, then the same link is rejected", async () => {
    const email = `once-${unique()}@test.local`;
    await call("/v1/auth/request-link", { method: "POST", body: { email, intent: "signup", displayName: "Once", clientIp: testIp() } });
    const token = await tokenFromMail(email);
    expect((await call("/v1/auth/verify", { method: "POST", body: { token } })).status).toBe(200);
    expect((await call("/v1/auth/verify", { method: "POST", body: { token } })).status).toBe(400);
  });

  it("rate-limits repeated link requests for one email", async () => {
    const email = `limit-${unique()}@test.local`;
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      statuses.push((await call("/v1/auth/request-link", { method: "POST", body: { email, intent: "signup", displayName: "Limit", clientIp: testIp() } })).status);
    }
    expect(statuses.slice(0, 5).every((s) => s === 202)).toBe(true);
    expect(statuses[5]).toBe(429);
  });

  it("logout ends the session", async () => {
    const session = await signUp(`logout-${unique()}@test.local`);
    expect((await call("/v1/me", { session })).status).toBe(200);
    await call("/v1/auth/logout", { method: "POST", session });
    expect((await call("/v1/me", { session })).status).toBe(401);
  });
});

describe("invitation lifecycle and public link", () => {
  it("creates a stable public id, hides drafts, publishes, and keeps the same URL", async () => {
    const created = await call("/v1/invitations", { method: "POST", session: hostA, body: { content: newInvitationContent() } });
    expect(created.status).toBe(201);
    const inv = created.json.invitation;
    expect(inv.publicId).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(inv.status).toBe("draft");

    // Draft links reveal nothing.
    expect((await call(`/v1/public/invitations/${inv.publicId}`)).status).toBe(404);

    // An incomplete draft cannot be published, and says what is missing.
    const early = await call(`/v1/invitations/${inv.id}/publish`, { method: "POST", session: hostA });
    expect(early.status).toBe(422);
    expect(Object.keys(early.json.errors).length).toBeGreaterThan(0);

    const saved = await call(`/v1/invitations/${inv.id}`, {
      method: "PUT",
      session: hostA,
      body: { version: inv.version, content: publishableContent() },
    });
    expect(saved.status).toBe(200);
    expect(saved.json.invitation.publicId).toBe(inv.publicId);

    const published = await call(`/v1/invitations/${inv.id}/publish`, { method: "POST", session: hostA });
    expect(published.status).toBe(200);
    expect(published.json.invitation.status).toBe("published");

    const pub = await call(`/v1/public/invitations/${inv.publicId}`);
    expect(pub.status).toBe(200);
    expect(publicInvitationSchema.safeParse(pub.json.invitation).success).toBe(true);
    expect(pub.json.invitation.publicId).toBe(inv.publicId);

    // Edits keep the same URL and show up publicly.
    const edited = await call(`/v1/invitations/${inv.id}`, {
      method: "PUT",
      session: hostA,
      body: { version: saved.json.invitation.version, content: publishableContent({ hostNames: "Ana & Ben" }) },
    });
    expect(edited.json.invitation.publicId).toBe(inv.publicId);
    expect((await call(`/v1/public/invitations/${inv.publicId}`)).json.invitation.hostNames).toBe("Ana & Ben");

    // Unpublish and archive hide it again.
    await call(`/v1/invitations/${inv.id}/unpublish`, { method: "POST", session: hostA });
    expect((await call(`/v1/public/invitations/${inv.publicId}`)).status).toBe(404);
    await call(`/v1/invitations/${inv.id}/publish`, { method: "POST", session: hostA });
    await call(`/v1/invitations/${inv.id}/archive`, { method: "POST", session: hostA });
    expect((await call(`/v1/public/invitations/${inv.publicId}`)).status).toBe(404);
  });

  it("requires a celebration name to publish an 'other' celebration", async () => {
    const created = await call("/v1/invitations", { method: "POST", session: hostA, body: { content: newInvitationContent("other") } });
    const inv = created.json.invitation;
    const saved = await call(`/v1/invitations/${inv.id}`, {
      method: "PUT",
      session: hostA,
      body: { version: inv.version, content: publishableContent({ eventType: "other", celebrationName: "" }) },
    });
    const blocked = await call(`/v1/invitations/${inv.id}/publish`, { method: "POST", session: hostA });
    expect(blocked.status).toBe(422);
    expect(blocked.json.errors).toHaveProperty("/celebrationName");

    await call(`/v1/invitations/${inv.id}`, {
      method: "PUT",
      session: hostA,
      body: { version: saved.json.invitation.version, content: publishableContent({ eventType: "other", celebrationName: "Housewarming" }) },
    });
    expect((await call(`/v1/invitations/${inv.id}/publish`, { method: "POST", session: hostA })).status).toBe(200);
    const listed = (await call("/v1/invitations", { session: hostA })).json.invitations.find((i: Json) => i.id === inv.id);
    expect(listed).toMatchObject({ eventType: "other", celebrationName: "Housewarming", theme: "asul", timezone: "Asia/Manila", coverUrl: null });
    expect((await call(`/v1/public/invitations/${inv.publicId}`)).json.invitation.celebrationName).toBe("Housewarming");
  });

  it("shares the map pin only when the host shows the address", async () => {
    const pin = { lat: 14.115, lng: 120.962, zoom: 15 };
    const shown = await publishedInvitation(hostA, { venueLocation: pin, showAddress: true });
    expect((await call(`/v1/public/invitations/${shown.publicId}`)).json.invitation.venueLocation).toEqual(pin);
    const hidden = await publishedInvitation(hostA, { venueLocation: pin, showAddress: false });
    const body = (await call(`/v1/public/invitations/${hidden.publicId}`)).json.invitation;
    expect(body.venueLocation).toBeUndefined();
    expect(body.venueAddress).toBeUndefined();
  });

  it("rejects impossible map coordinates", async () => {
    const created = await call("/v1/invitations", { method: "POST", session: hostA, body: { content: newInvitationContent() } });
    const inv = created.json.invitation;
    const res = await call(`/v1/invitations/${inv.id}`, {
      method: "PUT",
      session: hostA,
      body: { version: inv.version, content: { ...newInvitationContent(), venueLocation: { lat: 120, lng: 14 } } },
    });
    expect(res.status).toBe(422);
  });

  it("public responses carry no private or internal fields", async () => {
    const { publicId } = await publishedInvitation(hostA, { showAddress: false });
    const body = JSON.stringify((await call(`/v1/public/invitations/${publicId}`)).json);
    for (const forbidden of ["owner", "email", "rsvps", "guestName", "showAddress", "venueAddress", "version"]) {
      expect(body).not.toContain(forbidden);
    }
    // No numeric database ids anywhere (content item ids are strings).
    expect(body).not.toMatch(/"id":\d/);
  });

  it("stores content exactly as sent (validation never adds or changes fields)", async () => {
    const content = publishableContent();
    const created = await call("/v1/invitations", { method: "POST", session: hostA, body: { content: newInvitationContent() } });
    const inv = created.json.invitation;
    const saved = await call(`/v1/invitations/${inv.id}`, { method: "PUT", session: hostA, body: { version: inv.version, content } });
    expect(saved.status).toBe(200);
    const stored = (await call(`/v1/invitations/${inv.id}`, { session: hostA })).json.invitation.content;
    expect(stored.sections).toEqual(JSON.parse(JSON.stringify(content.sections)));
    const location = stored.sections.find((s: Json) => s.type === "map");
    expect(location.content).not.toHaveProperty("ornament");
  });

  it("rejects a stale save (edited elsewhere) with 409", async () => {
    const created = await call("/v1/invitations", { method: "POST", session: hostA, body: { content: newInvitationContent() } });
    const { id, version } = created.json.invitation;
    await call(`/v1/invitations/${id}`, { method: "PUT", session: hostA, body: { version, content: newInvitationContent() } });
    const stale = await call(`/v1/invitations/${id}`, { method: "PUT", session: hostA, body: { version, content: newInvitationContent() } });
    expect(stale.status).toBe(409);
    expect(stale.json.version).toBe(version + 1);
  });
});

describe("validation", () => {
  async function draft() {
    return (await call("/v1/invitations", { method: "POST", session: hostA, body: { content: newInvitationContent() } })).json.invitation;
  }

  it("rejects javascript: links, unknown sections and impossible dates", async () => {
    const inv = await draft();
    const save = (content: Json) => call(`/v1/invitations/${inv.id}`, { method: "PUT", session: hostA, body: { version: inv.version, content } });
    expect((await save({ ...newInvitationContent(), mapUrl: "javascript:alert(1)" })).status).toBe(422);
    expect((await save({ ...newInvitationContent(), sections: [{ id: "x", type: "html", title: "x", content: { html: "<script>" } }] })).status).toBe(422);
    expect((await save({ ...newInvitationContent(), eventDate: "2027-02-31" })).status).toBe(422);
    expect((await save({ ...newInvitationContent(), timezone: "Mars/Olympus" })).status).toBe(422);
  });

  it("drops photo entries that were not uploaded to this invitation", async () => {
    const inv = await draft();
    const content = { ...newInvitationContent(), photos: [{ id: "evil", url: "https://tracker.example/pixel.png", alt: "x" }] };
    const saved = await call(`/v1/invitations/${inv.id}`, { method: "PUT", session: hostA, body: { version: inv.version, content } });
    expect(saved.status).toBe(200);
    expect(saved.json.invitation.content.photos).toEqual([]);
  });

  it("accepts a real photo upload and serves it as a re-encoded file", async () => {
    const inv = await draft();
    // 1x1 PNG
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
    const form = new FormData();
    form.append("file", new Blob([png], { type: "image/png" }), "x.png");
    const up = await call(`/v1/invitations/${inv.id}/photos`, { method: "POST", session: hostA, form });
    expect(up.status).toBe(201);
    expect(up.json.photo.url).toMatch(/\/uploads\/[A-Za-z0-9_-]{22}\.(webp|jpg)$/);
    const file = await fetch(up.json.photo.url);
    expect(file.status).toBe(200);
    // The dashboard list shows the uploaded photo as the cover thumbnail.
    const listed = (await call("/v1/invitations", { session: hostA })).json.invitations.find((i: Json) => i.id === inv.id);
    expect(listed.coverUrl).toBe(up.json.photo.url);

    const notImage = new FormData();
    notImage.append("file", new Blob(["<?php echo 1;"], { type: "image/png" }), "x.png");
    expect((await call(`/v1/invitations/${inv.id}/photos`, { method: "POST", session: hostA, form: notImage })).status).toBe(422);
  });
});

async function publishedInvitation(session: string, overrides: Json = {}) {
  const created = await call("/v1/invitations", { method: "POST", session, body: { content: newInvitationContent() } });
  const inv = created.json.invitation;
  await call(`/v1/invitations/${inv.id}`, { method: "PUT", session, body: { version: inv.version, content: publishableContent(overrides) } });
  const published = await call(`/v1/invitations/${inv.id}/publish`, { method: "POST", session });
  expect(published.status).toBe(200);
  return { id: inv.id as number, publicId: inv.publicId as string };
}

describe("ownership boundaries", () => {
  it("another host cannot see, edit, publish, delete or read RSVPs of my invitation", async () => {
    const mine = await publishedInvitation(hostA);
    expect((await call(`/v1/invitations/${mine.id}`, { session: hostB })).status).toBe(404);
    expect((await call(`/v1/invitations/${mine.id}`, { method: "PUT", session: hostB, body: { version: 1, content: newInvitationContent() } })).status).toBe(404);
    expect((await call(`/v1/invitations/${mine.id}/unpublish`, { method: "POST", session: hostB })).status).toBe(404);
    expect((await call(`/v1/invitations/${mine.id}/rsvps`, { session: hostB })).status).toBe(404);
    expect((await call(`/v1/invitations/${mine.id}`, { method: "DELETE", session: hostB })).status).toBe(404);
    const list = await call("/v1/invitations", { session: hostB });
    expect(list.json.invitations.some((i: Json) => i.id === mine.id)).toBe(false);
    // Still intact for the owner.
    expect((await call(`/v1/public/invitations/${mine.publicId}`)).status).toBe(200);
  });
});

describe("RSVP", () => {
  const rsvp = (publicId: string, extra: Json = {}) =>
    call("/v1/public/rsvps", {
      method: "POST",
      body: { publicId, idempotencyKey: randomUUID(), guestName: "Juan dela Cruz", attending: true, partySize: 2, companions: companionsFor(Number(extra.partySize ?? 2)), clientIp: `198.51.100.${Math.floor(Math.random() * 250)}`, ...extra },
    });

  it("records one RSVP per form fill and only the owner can read it", async () => {
    const { id, publicId } = await publishedInvitation(hostA);
    const key = randomUUID();
    expect((await rsvp(publicId, { idempotencyKey: key, contact: "juan@example.com" })).status).toBe(201);
    const again = await rsvp(publicId, { idempotencyKey: key, contact: "juan@example.com" });
    expect(again.status).toBe(200);
    expect(again.json.duplicate).toBe(true);

    const list = await call(`/v1/invitations/${id}/rsvps`, { session: hostA });
    expect(list.json.rsvps).toHaveLength(1);
    expect(list.json.rsvps[0]).toMatchObject({ guestName: "Juan dela Cruz", attending: true, partySize: 2, contact: "juan@example.com" });
    expect((await call(`/v1/invitations/${id}/rsvps`, { session: hostB })).status).toBe(404);

    // Nothing about responses leaks through the public endpoint.
    expect(JSON.stringify((await call(`/v1/public/invitations/${publicId}`)).json)).not.toContain("Juan");

    // Owner can delete it.
    const rsvpId = list.json.rsvps[0].id;
    expect((await call(`/v1/invitations/${id}/rsvps/${rsvpId}`, { method: "DELETE", session: hostA })).status).toBe(204);
    expect((await call(`/v1/invitations/${id}/rsvps`, { session: hostA })).json.rsvps).toHaveLength(0);
  });

  it("validates input and the party size limit", async () => {
    const { publicId } = await publishedInvitation(hostA);
    expect((await rsvp(publicId, { guestName: "   " })).status).toBe(422);
    expect((await rsvp(publicId, { partySize: 3 })).status).toBe(422); // limit is 2
    expect((await rsvp(publicId, { attending: "yes" })).status).toBe(422);
    expect((await rsvp(publicId, { attending: false, partySize: 0 })).status).toBe(201);
  });

  it("requires a name for every companion", async () => {
    const { id, publicId } = await publishedInvitation(hostA, { rsvp: { enabled: true, partySizeLimit: 4 } });
    expect((await rsvp(publicId, { guestName: "All named", partySize: 4, companions: ["Niña Reyes", " Ben ", "Lia"] })).status).toBe(201);
    expect((await rsvp(publicId, { guestName: "Fewer seats used", partySize: 1 })).status).toBe(201);
    expect((await rsvp(publicId, { guestName: "Not coming", attending: false, partySize: 0, companions: ["Ben"] })).status).toBe(201);
    for (const companions of [["Ben", "Lia"], [], ["  "], undefined, [1], "Ben"]) {
      expect((await rsvp(publicId, { partySize: 2, companions })).status).toBe(422);
    }
    const { rsvps } = (await call(`/v1/invitations/${id}/rsvps`, { session: hostA })).json;
    expect(Object.fromEntries(rsvps.map((r: Json) => [r.guestName, r.companions]))).toEqual({
      "All named": ["Niña Reyes", "Ben", "Lia"],
      "Fewer seats used": [],
      "Not coming": [],
    });
  });

  it("silently drops honeypot submissions", async () => {
    const { id, publicId } = await publishedInvitation(hostA);
    expect((await rsvp(publicId, { website: "http://spam.example" })).status).toBe(201);
    expect((await call(`/v1/invitations/${id}/rsvps`, { session: hostA })).json.rsvps).toHaveLength(0);
  });

  it("is closed after the deadline, when turned off, and for unpublished invitations", async () => {
    const past = await publishedInvitation(hostA, { rsvp: { enabled: true, deadline: "2020-01-01", partySizeLimit: 2 } });
    expect((await rsvp(past.publicId)).status).toBe(409);
    const off = await publishedInvitation(hostA, { rsvp: { enabled: false, partySizeLimit: 2 } });
    expect((await rsvp(off.publicId)).status).toBe(409);
    const hidden = await publishedInvitation(hostA);
    await call(`/v1/invitations/${hidden.id}/unpublish`, { method: "POST", session: hostA });
    expect((await rsvp(hidden.publicId)).status).toBe(404);
  });

  it("rate-limits bursts from one IP", async () => {
    const { publicId } = await publishedInvitation(hostA);
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) statuses.push((await rsvp(publicId, { clientIp: "192.0.2.77" })).status);
    expect(statuses.slice(0, 10).every((s) => s === 201)).toBe(true);
    expect(statuses[10]).toBe(429);
  });
});

describe("guest list", () => {
  const listOnly = { rsvp: { enabled: true, partySizeLimit: 2, guestListOnly: true } };
  const importList = (id: number, guests: Json[], session = hostA) => call(`/v1/invitations/${id}/guests`, { method: "POST", session, body: { guests } });
  const guestsOf = async (id: number) => (await call(`/v1/invitations/${id}/guests`, { session: hostA })).json.guests as Json[];
  const lookup = (publicId: string, guestName: string, clientIp = testIp()) =>
    call("/v1/public/rsvps/lookup", { method: "POST", body: { publicId, guestName, clientIp } });
  const rsvp = (publicId: string, guestName: string, partySize = 1, extra: Json = {}) =>
    call("/v1/public/rsvps", {
      method: "POST",
      body: { publicId, idempotencyKey: randomUUID(), guestName, attending: true, partySize, companions: companionsFor(partySize), clientIp: testIp(), ...extra },
    });

  it("lets only listed guests RSVP, each up to their own number", async () => {
    const { id, publicId } = await publishedInvitation(hostA, listOnly);
    expect((await rsvp(publicId, "Juan dela Cruz")).status).toBe(403); // empty list: nobody
    const imported = await importList(id, [
      { name: "DELA CRUZ, Juan P.", canBring: 3 },
      { name: "Niña Reyes", canBring: 0 },
    ]);
    expect(imported.json).toEqual({ added: 2, updated: 0, repeated: [] });

    const stranger = await rsvp(publicId, "Pedro Santos");
    expect(stranger.status).toBe(403);
    expect(stranger.json.code).toBe("not_invited");
    expect((await lookup(publicId, "Pedro Santos")).status).toBe(403);

    expect((await lookup(publicId, "juan de la cruz")).json).toEqual({ maxParty: 4 });
    expect((await rsvp(publicId, "Juan dela Cruz", 5)).status).toBe(422);
    expect((await rsvp(publicId, "Juan dela Cruz", 4)).status).toBe(201); // above the general limit of 2
    expect((await rsvp(publicId, "nina reyes", 2)).status).toBe(422);
    expect((await rsvp(publicId, "nina reyes", 1)).status).toBe(201);

    expect((await guestsOf(id)).map((g) => [g.name, g.response.partySize])).toEqual([
      ["DELA CRUZ, Juan P.", 4],
      ["Niña Reyes", 1],
    ]);
    // The list never reaches the public page.
    expect(JSON.stringify((await call(`/v1/public/invitations/${publicId}`)).json)).not.toContain("DELA CRUZ");
  });

  it("accepts one response per guest, until the host deletes it", async () => {
    const { id, publicId } = await publishedInvitation(hostA, listOnly);
    await importList(id, [{ name: "Ana Reyes", canBring: 1 }]);
    const key = randomUUID();
    expect((await rsvp(publicId, "Ana Reyes", 2, { idempotencyKey: key })).status).toBe(201);
    expect((await rsvp(publicId, "Ana Reyes", 2, { idempotencyKey: key })).json.duplicate).toBe(true); // retry
    const again = await rsvp(publicId, "ANA REYES");
    expect([again.status, again.json.code]).toEqual([409, "already_responded"]);
    expect((await lookup(publicId, "Ana Reyes")).json.code).toBe("already_responded");
    const [{ id: rsvpId }] = (await call(`/v1/invitations/${id}/rsvps`, { session: hostA })).json.rsvps;
    await call(`/v1/invitations/${id}/rsvps/${rsvpId}`, { method: "DELETE", session: hostA });
    expect((await rsvp(publicId, "Ana Reyes")).status).toBe(201);
  });

  it("does not guess between two similar names", async () => {
    const { id, publicId } = await publishedInvitation(hostA, listOnly);
    await importList(id, [
      { name: "Maria A. Santos", canBring: 1 },
      { name: "Maria B. Santos", canBring: 2 },
    ]);
    expect((await lookup(publicId, "Maria Santos")).status).toBe(403);
    expect((await lookup(publicId, "Maria B Santos")).json.maxParty).toBe(3);
  });

  it("updates numbers when the list is uploaded again, and keeps responses connected", async () => {
    const { id, publicId } = await publishedInvitation(hostA); // open to anyone
    expect((await rsvp(publicId, "Ana Reyes", 2)).status).toBe(201); // before the list exists
    await importList(id, [{ name: "Ana Reyes", canBring: 1 }]);
    const again = await importList(id, [
      { name: "ana reyes", canBring: 4 },
      { name: "Ben Cruz", canBring: 0 },
      { name: "Ben Cruz", canBring: 2 },
    ]);
    expect(again.json).toEqual({ added: 1, updated: 1, repeated: ["Ben Cruz"] });
    expect((await guestsOf(id)).map((g) => [g.name, g.canBring, g.response?.partySize])).toEqual([
      ["ana reyes", 4, 2],
      ["Ben Cruz", 2, undefined],
    ]);
    // An open invitation still accepts anyone, and the same name twice.
    expect((await rsvp(publicId, "Pedro Santos")).status).toBe(201);
    expect((await rsvp(publicId, "Ana Reyes")).status).toBe(201);

    // Clearing the list keeps responses; uploading it again reconnects them.
    expect((await call(`/v1/invitations/${id}/guests`, { method: "DELETE", session: hostA })).status).toBe(204);
    expect((await call(`/v1/invitations/${id}/rsvps`, { session: hostA })).json.rsvps).toHaveLength(3);
    await importList(id, [{ name: "Ana Reyes", canBring: 1 }]);
    expect((await guestsOf(id))[0].response).not.toBeNull();
  });

  it("validates rows, and saves nothing when one is wrong", async () => {
    const { id } = await publishedInvitation(hostA);
    const ok = { name: "Ana", canBring: 1 };
    for (const bad of [{ name: " ", canBring: 1 }, { name: "Ben", canBring: 20 }, { name: "Ben", canBring: -1 }, { name: "Ben", canBring: "2" }, "Ben"]) {
      expect((await importList(id, [ok, bad as Json])).status).toBe(422);
    }
    expect((await importList(id, Array.from({ length: 1001 }, (_, i) => ({ name: `Guest ${i}`, canBring: 0 })))).status).toBe(422);
    expect(await guestsOf(id)).toEqual([]);
    expect((await importList(id, Array.from({ length: 1000 }, (_, i) => ({ name: `Guest ${i}`, canBring: 0 })))).json.added).toBe(1000);
    expect((await importList(id, [ok])).status).toBe(422);
  });

  it("only the owner can see or change the list", async () => {
    const { id } = await publishedInvitation(hostA);
    const other = await publishedInvitation(hostB);
    await importList(id, [{ name: "Ana Reyes", canBring: 1 }]);
    const [{ id: guestId }] = await guestsOf(id);
    const base = `/v1/invitations/${id}/guests`;
    expect((await call(base, { session: hostB })).status).toBe(404);
    expect((await importList(id, [{ name: "X", canBring: 1 }], hostB)).status).toBe(404);
    expect((await call(base, { method: "DELETE", session: hostB })).status).toBe(404);
    for (const path of [`${base}/${guestId}`, `/v1/invitations/${other.id}/guests/${guestId}`]) {
      expect((await call(path, { method: "PUT", session: hostB, body: { canBring: 9 } })).status).toBe(404);
      expect((await call(path, { method: "DELETE", session: hostB })).status).toBe(404);
    }
    expect((await call(`${base}/${guestId}`, { method: "PUT", session: hostA, body: { canBring: 5 } })).status).toBe(204);
    expect((await guestsOf(id))[0].canBring).toBe(5);
    expect((await call(`${base}/${guestId}`, { method: "DELETE", session: hostA })).status).toBe(204);
    expect(await guestsOf(id)).toEqual([]);
  });

  it("rate-limits name guessing", async () => {
    const { publicId } = await publishedInvitation(hostA, listOnly);
    const statuses: number[] = [];
    for (let i = 0; i < 21; i++) statuses.push((await lookup(publicId, `Guess ${i}`, "192.0.2.88")).status);
    expect(statuses[19]).toBe(403);
    expect(statuses[20]).toBe(429);
  });
});
