/**
 * Gunita brand: the envelope-and-vine mark (public/brand/gunita-mark.png,
 * generated from brand/gunita-logo-source.png by
 * scripts/generate-brand-assets.mjs) next to the name.
 * The mark scales with the text size (1.35em).
 */
export function Wordmark({ className = "", markOnly = false }: { className?: string; markOnly?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-[0.4em] align-middle ${className}`}>
      {/* Decorative next to the name; the name itself is the accessible text. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/gunita-mark.png"
        alt={markOnly ? "Gunita" : ""}
        width={256}
        height={256}
        className="h-[1.35em] w-[1.35em] shrink-0 rounded-[22%] shadow-[0_1px_2px_rgba(0,0,0,0.08)]"
      />
      {markOnly ? null : <span className="font-display font-semibold tracking-[0.08em]">Gunita</span>}
    </span>
  );
}
