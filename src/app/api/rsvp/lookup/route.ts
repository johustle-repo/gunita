import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { api } from "@/lib/api/client";
import { clientIp } from "@/lib/request-ip";
import { rsvpError } from "../errors";

const lookupInput = z.object({
  publicId: z.string().regex(/^[A-Za-z0-9_-]{22}$/),
  guestName: z.string().max(200),
});

/** Guest-list invitations: is this name invited, and how many people may come? */
export async function POST(request: NextRequest) {
  const parsed = lookupInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Please check your name and try again." }, { status: 400 });
  }
  try {
    const { maxParty } = await api<{ maxParty: number }>("/v1/public/rsvps/lookup", {
      method: "POST",
      body: { ...parsed.data, clientIp: clientIp(request.headers) },
    });
    return NextResponse.json({ maxParty });
  } catch (error) {
    return rsvpError(error);
  }
}
