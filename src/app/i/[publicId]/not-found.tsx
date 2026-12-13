import Link from "next/link";
import { Wordmark } from "@/components/brand/Wordmark";

/** Same page for unknown, draft, unpublished and archived links: reveals nothing. */
export default function InvitationUnavailable() {
  return (
    <main className="inv-texture flex min-h-dvh items-center justify-center px-6 py-16 text-center">
      <div className="max-w-md">
        <h1 className="font-display text-4xl font-medium">This invitation isn&apos;t available</h1>
        <p className="mt-4 leading-relaxed text-ink-soft">
          The link may be mistyped, or the invitation hasn&apos;t been published yet or was taken down by its host.
          Please check the link with the person who sent it to you.
        </p>
        <Link href="/" className="mt-10 inline-block text-ink-soft hover:text-ink">
          <Wordmark className="text-xl" />
        </Link>
      </div>
    </main>
  );
}
