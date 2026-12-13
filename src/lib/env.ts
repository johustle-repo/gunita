/**
 * Absolute base URL for links shown to hosts and used in social previews.
 * Set NEXT_PUBLIC_SITE_URL in production (e.g. https://your-domain.com).
 * On Vercel preview deployments the Vercel URL is used as a fallback.
 */
export function siteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  const vercel = process.env.VERCEL_URL?.trim();
  if (vercel) return `https://${vercel}`;
  if (process.env.NODE_ENV === "production") {
    throw new Error("NEXT_PUBLIC_SITE_URL is not set");
  }
  return "http://localhost:3000";
}

export function invitationUrl(publicId: string): string {
  return `${siteUrl()}/i/${publicId}`;
}

/** The built-in demo invitation is served at /i/demo unless disabled. */
export function demoEnabled(): boolean {
  return process.env.GUNITA_DISABLE_DEMO !== "true";
}
