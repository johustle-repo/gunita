import "server-only";
import { notFound } from "next/navigation";
import { api, ApiError } from "@/lib/api/client";
import type { Guest, HostInvitation, Rsvp } from "./types";

/** Loads one of the signed-in host's invitations; anything else is a 404. */
export async function loadInvitation(session: string, id: string): Promise<HostInvitation> {
  if (!/^\d{1,19}$/.test(id)) notFound();
  try {
    return (await api<{ invitation: HostInvitation }>(`/v1/invitations/${id}`, { session })).invitation;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}

export async function loadRsvps(session: string, id: number): Promise<Rsvp[]> {
  return (await api<{ rsvps: Rsvp[] }>(`/v1/invitations/${id}/rsvps`, { session })).rsvps;
}

export async function loadGuests(session: string, id: number): Promise<Guest[]> {
  return (await api<{ guests: Guest[] }>(`/v1/invitations/${id}/guests`, { session })).guests;
}
