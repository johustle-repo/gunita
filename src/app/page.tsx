import Link from "next/link";
import { Wordmark } from "@/components/brand/Wordmark";

export default function Home() {
  return (
    <main className="inv-texture flex min-h-dvh flex-col">
      <header className="flex items-center justify-between px-6 py-5 sm:px-10">
        <Wordmark className="text-2xl" />
        <nav className="flex items-center gap-2 text-sm">
          <Link href="/sign-in" className="rounded-full px-4 py-2 hover:bg-paper">
            Sign in
          </Link>
          <Link href="/sign-up" className="rounded-full bg-ink px-4 py-2 text-paper hover:opacity-90">
            Create account
          </Link>
        </nav>
      </header>
      <div className="flex flex-1 items-center justify-center px-6 pb-20 text-center">
        <div className="max-w-xl">
          <h1 className="font-display text-5xl leading-tight font-medium sm:text-6xl">
            Invitations your guests will remember
          </h1>
          <p className="mt-6 text-lg leading-relaxed text-ink-soft">
            Create a beautiful invitation page for your wedding or celebration, share one link, and collect RSVPs —
            free.
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <Link href="/sign-up" className="rounded-full bg-ink px-6 py-3 text-paper hover:opacity-90">
              Create a free account
            </Link>
            <Link href="/i/demo" className="rounded-full border border-ink px-6 py-3 hover:bg-paper">
              See an example
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
