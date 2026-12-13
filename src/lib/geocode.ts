import "server-only";
import { siteUrl } from "@/lib/env";

/**
 * Address search with OpenStreetMap Nominatim, following its usage policy
 * (https://operations.osmfoundation.org/policies/nominatim/):
 * - at most one request per second (queued here),
 * - an identifying User-Agent and Referer,
 * - results cached, and searches only on an explicit button press
 *   (no search-as-you-type), from signed-in hosts only.
 */

export type GeocodeResult = { label: string; lat: number; lng: number };

const ENDPOINT = process.env.GEOCODER_URL?.replace(/\/+$/, "") || "https://nominatim.openstreetmap.org";
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const cache = new Map<string, { at: number; results: GeocodeResult[] }>();
let queue: Promise<unknown> = Promise.resolve();
let lastCall = 0;

function throttled<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const wait = lastCall + 1100 - Date.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    lastCall = Date.now();
    return task();
  });
  queue = run.catch(() => undefined);
  return run;
}

export async function geocode(query: string): Promise<GeocodeResult[]> {
  const key = query.trim().toLowerCase().replace(/\s+/g, " ");
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.results;

  const results = await throttled(async () => {
    const url = new URL(`${ENDPOINT}/search`);
    url.searchParams.set("q", key);
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("limit", "5");
    url.searchParams.set("accept-language", "en");
    const response = await fetch(url, {
      headers: { "user-agent": `Gunita/0.1 (+${siteUrl()})`, referer: siteUrl() },
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`Geocoder responded ${response.status}`);
    const data = (await response.json()) as { display_name?: string; lat?: string; lon?: string }[];
    return data
      .map((item) => ({ label: String(item.display_name ?? ""), lat: Number(item.lat), lng: Number(item.lon) }))
      .filter((r) => r.label && Number.isFinite(r.lat) && Number.isFinite(r.lng));
  });

  if (cache.size > 500) cache.delete(cache.keys().next().value!);
  cache.set(key, { at: Date.now(), results });
  return results;
}
