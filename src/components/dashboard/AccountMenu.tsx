"use client";

import { signOut } from "@/lib/auth/actions";
import { monogram } from "@/lib/invitation/monogram";

export function AccountMenu({ name, email }: { name: string | null; email: string }) {
  const initials = monogram(name || email.split("@")[0]) || "?";
  return (
    <details className="relative">
      <summary
        className="flex cursor-pointer list-none items-center gap-2 rounded-full border border-line bg-paper py-1 pr-3 pl-1 text-sm hover:border-ink/40 [&::-webkit-details-marker]:hidden"
        aria-label="Account"
      >
        <span aria-hidden className="font-display flex h-8 w-8 items-center justify-center rounded-full bg-ink text-sm text-paper">
          {initials.replace("&", "")}
        </span>
        <span className="hidden sm:inline">{name ?? email}</span>
        <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </summary>
      <div className="absolute right-0 z-20 mt-2 w-64 rounded-2xl border border-line bg-paper p-2 shadow-lg">
        <div className="px-3 py-2">
          {name ? <p className="font-medium">{name}</p> : null}
          <p className="truncate text-sm text-ink-soft">{email}</p>
        </div>
        <div className="my-1 border-t border-line" />
        <form action={signOut}>
          <button className="w-full rounded-xl px-3 py-2 text-left text-sm hover:bg-paper-warm">Sign out</button>
        </form>
      </div>
    </details>
  );
}
