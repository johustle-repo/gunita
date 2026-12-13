import { NextResponse } from "next/server";
import { getSessionToken } from "@/lib/auth/session";
import { api, ApiError } from "@/lib/api/client";
import { rsvpsToCsv } from "@/lib/invitations/csv";
import type { Rsvp } from "@/lib/invitations/types";

export async function GET(_request: Request, ctx: RouteContext<"/dashboard/invitations/[id]/rsvps.csv">) {
  const session = await getSessionToken();
  if (!session) return NextResponse.redirect(new URL("/sign-in", _request.url));
  const { id } = await ctx.params;
  if (!/^\d{1,19}$/.test(id)) return new NextResponse("Not found", { status: 404 });
  try {
    const { rsvps } = await api<{ rsvps: Rsvp[] }>(`/v1/invitations/${id}/rsvps`, { session });
    return new NextResponse(rsvpsToCsv(rsvps), {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="gunita-rsvps-${id}.csv"`,
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 401)) {
      return new NextResponse("Not found", { status: 404 });
    }
    throw error;
  }
}
