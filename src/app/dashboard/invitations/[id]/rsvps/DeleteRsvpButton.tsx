"use client";

import { useTransition } from "react";
import { deleteRsvp } from "@/lib/invitations/actions";

export function DeleteRsvpButton({ invitationId, rsvpId, name }: { invitationId: number; rsvpId: number; name: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (!window.confirm(`Delete ${name}'s response? This cannot be undone.`)) return;
        start(async () => {
          const result = await deleteRsvp(invitationId, rsvpId);
          if (!result.ok) window.alert("Couldn't delete. Please try again.");
        });
      }}
      className="rounded-md px-2 py-1 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
      aria-label={`Delete response from ${name}`}
    >
      {pending ? "Deleting…" : "Delete"}
    </button>
  );
}
