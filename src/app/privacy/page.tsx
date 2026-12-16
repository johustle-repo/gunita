import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Privacy" };

// DRAFT: to be completed in the ship-readiness phase and reviewed against the
// Philippine Data Privacy Act of 2012 (RA 10173) before launch.
export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16 leading-relaxed">
      <p className="inv-eyebrow">Draft</p>
      <h1 className="font-display mt-2 text-4xl font-medium">Privacy</h1>
      <h2 className="mt-8 text-lg font-semibold">Hosts</h2>
      <p className="mt-2">
        To create an account we store your name and email address. We use your email only to send sign-in links and
        important account messages.
      </p>
      <p className="mt-4">
        If you use &ldquo;Fill from a PDF&rdquo;, the text of the PDF you choose (including any names in it) is sent to
        Groq, an AI service, only to read the invitation details. Gunita does not keep the PDF.
      </p>
      <h2 className="mt-8 text-lg font-semibold">Guests</h2>
      <p className="mt-2">
        RSVP answers (name, attendance, party size, the names of companions, and any optional contact or message) are visible
        only to the host who created the invitation. They are never shown publicly, sold, or used for ads.
      </p>
      <p className="mt-4">
        A host can upload a guest list (names and how many people each guest may bring) to limit who can RSVP. Only that
        host can see the list. Anyone who enters a name is told only whether that name can RSVP, whether it has already
        replied, and how many seats it has.
      </p>
      <p className="mt-4">
        To have your RSVP deleted, contact the invitation&apos;s host. A complete privacy notice will be published
        before the official launch.
      </p>
      <Link href="/" className="mt-10 inline-block text-ink-soft hover:underline">
        ← Back
      </Link>
    </main>
  );
}
