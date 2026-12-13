import { NextResponse, type NextRequest } from "next/server";
import { getSessionToken } from "@/lib/auth/session";
import { geocode } from "@/lib/geocode";

/** Venue search for the editor (signed-in hosts only). */
export async function GET(request: NextRequest) {
  if (!(await getSessionToken())) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 3 || q.length > 200) {
    return NextResponse.json({ error: "Type at least 3 characters." }, { status: 400 });
  }
  try {
    return NextResponse.json({ results: await geocode(q) });
  } catch (error) {
    console.error("geocode failed", error);
    return NextResponse.json({ error: "Map search is unavailable right now. You can place the pin by clicking the map." }, { status: 502 });
  }
}
