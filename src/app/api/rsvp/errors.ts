import { NextResponse } from "next/server";
import { ApiError } from "@/lib/api/client";

const messages: Record<number, string> = {
  403: "This name isn't on the guest list.",
  404: "This invitation is no longer available.",
  409: "RSVP is closed for this invitation.",
  422: "Please check your answers and try again.",
  429: "Too many responses. Please try again later.",
};

/** API refusals as a guest-readable message; `code` lets the form show it in the invitation's language. */
export function rsvpError(error: unknown): NextResponse {
  if (!(error instanceof ApiError)) throw error;
  const status = messages[error.status] ? error.status : 502;
  return NextResponse.json({ error: messages[status] ?? "Couldn't send. Please try again.", code: error.body.code }, { status });
}
