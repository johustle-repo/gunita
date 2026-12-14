import { NextResponse, type NextRequest } from "next/server";
import { drivingRoute } from "@/lib/route";

const POINT = /^(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/;

/** "lat,lng" rounded to 5 decimals (~1 m), or null when invalid. */
function point(raw: string | null): string | null {
  const m = raw?.match(POINT);
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return `${lat.toFixed(5)},${lng.toFixed(5)}`;
}

/** Driving route between two venue pins, for the guest page's map. */
export async function GET(request: NextRequest) {
  const from = point(request.nextUrl.searchParams.get("from"));
  const to = point(request.nextUrl.searchParams.get("to"));
  if (!from || !to) return NextResponse.json({ error: "Invalid points." }, { status: 400 });
  // Venues of one celebration: keep the router for short trips only.
  const [a, b] = [from, to].map((p) => p.split(",").map(Number));
  if (Math.abs(a[0] - b[0]) > 3 || Math.abs(a[1] - b[1]) > 3) {
    return NextResponse.json({ error: "The venues are too far apart for a route." }, { status: 422 });
  }
  try {
    const route = await drivingRoute(from, to);
    return NextResponse.json(route, { headers: { "Cache-Control": "public, max-age=86400" } });
  } catch (error) {
    console.error("route failed", error);
    return NextResponse.json({ error: "No route available." }, { status: 502 });
  }
}
