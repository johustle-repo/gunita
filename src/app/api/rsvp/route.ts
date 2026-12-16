import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { api } from "@/lib/api/client";
import { clientIp } from "@/lib/request-ip";
import { rsvpError } from "./errors";

const rsvpInput = z.object({
  publicId: z.string().regex(/^[A-Za-z0-9_-]{22}$/),
  idempotencyKey: z.uuid(),
  guestName: z.string().max(200),
  attending: z.boolean(),
  partySize: z.number().int().min(0).max(20),
  companions: z.array(z.string().max(200)).max(19).optional(),
  contact: z.string().max(200).optional(),
  message: z.string().max(1000).optional(),
  website: z.string().max(200).optional(),
});

/** Guest RSVP: forwarded to the API with the guest's IP for rate limiting. */
export async function POST(request: NextRequest) {
  const parsed = rsvpInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid response. Please check and try again." }, { status: 400 });
  }
  try {
    await api("/v1/public/rsvps", {
      method: "POST",
      body: { ...parsed.data, clientIp: clientIp(request.headers) },
    });
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    return rsvpError(error);
  }
}
