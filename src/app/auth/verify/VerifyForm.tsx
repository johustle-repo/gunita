"use client";

import Link from "next/link";
import { useActionState } from "react";
import { verifyMagicLink, type VerifyState } from "@/lib/auth/actions";

export function VerifyForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<VerifyState, FormData>(verifyMagicLink, { status: "idle" });
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      {state.status === "error" ? (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
          {state.message}{" "}
          <Link href="/sign-in" className="underline">
            Get a new link
          </Link>
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-full bg-ink px-6 py-3 font-semibold text-paper hover:opacity-90 disabled:opacity-60"
      >
        {pending ? "Signing in…" : "Continue"}
      </button>
    </form>
  );
}
