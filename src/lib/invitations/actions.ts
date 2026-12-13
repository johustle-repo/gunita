"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { api, ApiError } from "@/lib/api/client";
import { requireUser } from "@/lib/auth/session";
import { EVENT_TYPES, type InvitationContent } from "@/lib/invitation/schema";
import { newInvitationContent } from "@/lib/invitation/template";
import type { FieldErrors, HostInvitation, SaveResult, StatusResult } from "./types";

/*
 * Every action re-checks the session; the API then checks that the invitation
 * belongs to that host (another host's invitation is a 404).
 */

function validId(id: unknown): number {
  if (typeof id !== "number" || !Number.isSafeInteger(id) || id < 1) throw new Error("Invalid invitation id");
  return id;
}

export async function createInvitation(form: FormData) {
  const { session } = await requireUser();
  const requested = String(form.get("eventType") ?? "wedding");
  const eventType = (EVENT_TYPES as readonly string[]).includes(requested)
    ? (requested as (typeof EVENT_TYPES)[number])
    : "wedding";
  const { invitation } = await api<{ invitation: HostInvitation }>("/v1/invitations", {
    method: "POST",
    session,
    body: { content: newInvitationContent(eventType) },
  });
  redirect(`/dashboard/invitations/${invitation.id}`);
}

export async function saveInvitation(id: number, version: number, content: InvitationContent): Promise<SaveResult> {
  const { session } = await requireUser();
  try {
    const { invitation } = await api<{ invitation: HostInvitation }>(`/v1/invitations/${validId(id)}`, {
      method: "PUT",
      session,
      body: { version, content },
    });
    return { ok: true, version: invitation.version, updatedAt: invitation.updatedAt };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 409) return { ok: false, kind: "conflict", version: Number(error.body.version) };
      if (error.status === 422) {
        return { ok: false, kind: "invalid", errors: (error.body.errors as FieldErrors) ?? {}, message: error.message };
      }
    }
    console.error("save failed", error);
    return { ok: false, kind: "error", message: "Couldn't save. Check your connection and try again." };
  }
}

export async function changeStatus(id: number, action: "publish" | "unpublish" | "archive"): Promise<StatusResult> {
  const { session } = await requireUser();
  try {
    const { invitation } = await api<{ invitation: HostInvitation }>(`/v1/invitations/${validId(id)}/${action}`, {
      method: "POST",
      session,
    });
    revalidatePath("/dashboard");
    return { ok: true, invitation };
  } catch (error) {
    if (error instanceof ApiError && error.status === 422) {
      return { ok: false, errors: (error.body.errors as FieldErrors) ?? {}, message: "Some required details are missing." };
    }
    console.error(`${action} failed`, error);
    return { ok: false, message: `Couldn't ${action}. Please try again.` };
  }
}

export async function deleteInvitation(id: number) {
  const { session } = await requireUser();
  await api(`/v1/invitations/${validId(id)}`, { method: "DELETE", session });
  revalidatePath("/dashboard");
  redirect("/dashboard");
}

export async function deletePhoto(id: number, photoId: string): Promise<{ ok: boolean }> {
  const { session } = await requireUser();
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(photoId)) return { ok: false };
  try {
    await api(`/v1/invitations/${validId(id)}/photos/${photoId}`, { method: "DELETE", session });
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export async function deleteRsvp(id: number, rsvpId: number): Promise<{ ok: boolean }> {
  const { session } = await requireUser();
  try {
    await api(`/v1/invitations/${validId(id)}/rsvps/${validId(rsvpId)}`, { method: "DELETE", session });
    revalidatePath(`/dashboard/invitations/${id}/rsvps`);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}
