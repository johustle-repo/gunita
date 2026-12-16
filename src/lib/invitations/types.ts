import type { EventType, InvitationContent, ThemeName } from "@/lib/invitation/schema";

export type InvitationStatus = "draft" | "published" | "archived";

/** What the host editor receives from the API. */
export type HostInvitation = {
  id: number;
  publicId: string;
  status: InvitationStatus;
  version: number;
  content: InvitationContent;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
};

export type InvitationSummary = {
  id: number;
  publicId: string;
  status: InvitationStatus;
  eventType: EventType;
  celebrationName: string | null;
  hostNames: string;
  theme: ThemeName;
  timezone: string;
  coverUrl: string | null;
  eventDate: string | null;
  updatedAt: string;
  publishedAt: string | null;
  responses: number;
  guestsAttending: number;
};

export type Rsvp = {
  id: number;
  guestName: string;
  attending: boolean;
  partySize: number;
  /** Names of the people coming along; responses from before names were required can have fewer than partySize - 1. */
  companions: string[];
  contact: string | null;
  message: string | null;
  /** The response belongs to a guest on the host's list. */
  onGuestList: boolean;
  createdAt: string;
};

/** Someone on the host's guest list. */
export type Guest = {
  id: number;
  name: string;
  /** People this guest may bring, not counting the guest. */
  canBring: number;
  response: { attending: boolean; partySize: number } | null;
};

export type GuestImportResult =
  | { ok: true; added: number; updated: number; repeated: string[] }
  | { ok: false; message: string };

export type FieldErrors = Record<string, string>;

export type SaveResult =
  | { ok: true; version: number; updatedAt: string }
  | { ok: false; kind: "conflict"; version: number }
  | { ok: false; kind: "invalid"; errors: FieldErrors; message: string }
  | { ok: false; kind: "error"; message: string };

export type StatusResult =
  | { ok: true; invitation: HostInvitation }
  | { ok: false; errors?: FieldErrors; message: string };
