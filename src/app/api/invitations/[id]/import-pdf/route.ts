import { NextResponse, type NextRequest } from "next/server";
import { api, ApiError } from "@/lib/api/client";
import { getSessionToken } from "@/lib/auth/session";
import { extractInvitationFromPdf, pdfImportConfigured, PdfReadError } from "@/lib/invitation/pdf-extract";

// Reading a PDF usually takes seconds; allow for a slow response.
export const maxDuration = 120;

// Vercel accepts request bodies up to 4.5 MB.
const MAX_BYTES = 4 * 1024 * 1024;

/**
 * "Fill from PDF": reads the host's invitation PDF and returns the details.
 * Nothing is saved here; the editor applies the result and autosaves it.
 * The PDF itself is not stored.
 */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/invitations/[id]/import-pdf">) {
  if (!pdfImportConfigured()) {
    return NextResponse.json({ error: "Filling from a PDF isn't set up on this site yet." }, { status: 503 });
  }
  const session = await getSessionToken();
  if (!session) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const { id } = await ctx.params;
  if (!/^\d{1,19}$/.test(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Only the invitation's owner may use this (also confirms the session is valid).
  try {
    await api(`/v1/invitations/${id}`, { session });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
    if (error instanceof ApiError && error.status === 404) return NextResponse.json({ error: "Not found" }, { status: 404 });
    throw error;
  }

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No PDF received." }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "The PDF is larger than 4 MB. Try exporting it smaller (e.g. “Compress” in Canva)." }, { status: 413 });
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (new TextDecoder("latin1").decode(bytes.subarray(0, 5)) !== "%PDF-") {
    return NextResponse.json({ error: "That file isn't a PDF." }, { status: 415 });
  }

  try {
    const extraction = await extractInvitationFromPdf(bytes);
    return NextResponse.json({ extraction });
  } catch (error) {
    if (error instanceof PdfReadError) return NextResponse.json({ error: error.message }, { status: 422 });
    console.error("pdf import crashed", error);
    return NextResponse.json({ error: "Reading the PDF failed. Please try again." }, { status: 500 });
  }
}
