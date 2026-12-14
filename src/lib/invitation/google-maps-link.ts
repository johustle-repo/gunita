/** Hosts of Google Maps links a host may paste (full and short share links). */
const SHORT_HOSTS = new Set(["maps.app.goo.gl", "goo.gl", "g.co"]);
const GOOGLE_HOST = /^(?:www\.|maps\.)?google\.[a-z]{2,3}(?:\.[a-z]{2})?$/i;

function parse(url: string): URL | null {
  try {
    const u = new URL(url.trim());
    return u.protocol === "https:" || u.protocol === "http:" ? u : null;
  } catch {
    return null;
  }
}

/** A Google Maps short share link (maps.app.goo.gl/…), which has no coordinates until it is opened. */
export function isShortMapsLink(url: string): boolean {
  const u = parse(url);
  if (!u) return false;
  const host = u.hostname.toLowerCase();
  if (host === "maps.app.goo.gl") return true;
  return SHORT_HOSTS.has(host) && u.pathname.startsWith("/maps");
}

/** A Google Maps link: a full google.com/maps link or a short share link. */
export function isGoogleMapsLink(url: string): boolean {
  const u = parse(url);
  if (!u) return false;
  if (isShortMapsLink(url)) return true;
  const host = u.hostname.toLowerCase();
  if (!GOOGLE_HOST.test(host)) return false;
  return host.startsWith("maps.") || u.pathname.startsWith("/maps");
}

/** Hosts a short link may redirect through (checked on every hop). */
export function isAllowedRedirectHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return SHORT_HOSTS.has(host) || GOOGLE_HOST.test(host) || host === "consent.google.com";
}
