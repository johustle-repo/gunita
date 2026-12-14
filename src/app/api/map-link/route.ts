import { NextResponse, type NextRequest } from "next/server";
import { getSessionToken } from "@/lib/auth/session";
import { isAllowedRedirectHost, isShortMapsLink } from "@/lib/invitation/google-maps-link";
import { pinFromMapUrl } from "@/lib/invitation/map-url";

/**
 * Opens a Google Maps short share link (maps.app.goo.gl/…) to find the
 * coordinates in the full link it leads to. Signed-in hosts only; only Google
 * hosts are ever requested, and only their redirect headers are read.
 */
export async function GET(request: NextRequest) {
  if (!(await getSessionToken())) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const url = request.nextUrl.searchParams.get("url")?.trim() ?? "";
  if (url.length > 2048 || !isShortMapsLink(url)) {
    return NextResponse.json({ error: "Paste a Google Maps link." }, { status: 400 });
  }
  let current = url;
  try {
    for (let hop = 0; hop < 6; hop++) {
      const pin = pinFromMapUrl(current);
      if (pin) return NextResponse.json({ url: current, pin });
      // A consent page carries the real link in ?continue=
      const next = new URL(current);
      const cont = next.hostname === "consent.google.com" ? next.searchParams.get("continue") : null;
      if (cont) {
        current = cont;
        continue;
      }
      const response = await fetch(current, {
        redirect: "manual",
        headers: { "User-Agent": "Mozilla/5.0 (compatible; GunitaLinkCheck/1.0)", "Accept-Language": "en" },
        signal: AbortSignal.timeout(8000),
      });
      const location = response.headers.get("location");
      if (response.status < 300 || response.status >= 400 || !location) break;
      const target = new URL(location, current);
      if (target.protocol !== "https:" || !isAllowedRedirectHost(target.hostname)) break;
      current = target.toString();
    }
  } catch (error) {
    console.error("map link resolve failed", error);
  }
  const pin = pinFromMapUrl(current);
  if (pin) return NextResponse.json({ url: current, pin });
  return NextResponse.json({ error: "no-location", url: current }, { status: 422 });
}
