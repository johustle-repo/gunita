import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { api, ApiError } from "@/lib/api/client";
import { clientIp } from "@/lib/request-ip";

const rsvpInput = z.object({
  publicId: z.string().regex(/^[A-Za-z0-9_-]{22}$/),
  idempotencyKey: z.uuid(),
  guestName: z.string().max(200),
  attending: z.boolean(),
  partySize: z.number().int().min(0).max(20),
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
    if (error instanceof ApiError) {
      const messages: Record<number, string> = {
        404: "This invitation is no longer available.",
        409: "RSVP is closed for this invitation.",
        422: "Please check your answers and try again.",
        429: "Too many responses. Please try again later.",
      };
      const status = messages[error.status] ? error.status : 502;
      return NextResponse.json({ error: messages[status] ?? "Couldn't send. Please try again." }, { status });
    }
    throw error;
  }
}
