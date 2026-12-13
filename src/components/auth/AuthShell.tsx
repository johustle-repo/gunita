import Link from "next/link";
import { Wordmark } from "@/components/brand/Wordmark";

export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <main className="inv-texture flex min-h-dvh items-center justify-center px-6 py-16">
      <div className="w-full max-w-sm text-center">
        <Link href="/" className="text-ink">
          <Wordmark className="text-3xl" />
        </Link>
        <h1 className="font-display mt-8 text-3xl font-medium">{title}</h1>
        {subtitle ? <p className="mt-3 text-ink-soft">{subtitle}</p> : null}
        <div className="mt-8">{children}</div>
      </div>
    </main>
  );
}
