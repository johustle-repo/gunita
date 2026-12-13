import { NextResponse, type NextRequest } from "next/server";
import { api, ApiError } from "@/lib/api/client";
import { getSessionToken } from "@/lib/auth/session";

const MAX_BYTES = 4 * 1024 * 1024;
const TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

/** Host photo upload, forwarded to the API (which re-encodes and stores it). */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/invitations/[id]/photos">) {
  const session = await getSessionToken();
  if (!session) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  const { id } = await ctx.params;
  if (!/^\d{1,19}$/.test(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No photo received." }, { status: 400 });
  if (!TYPES.has(file.type)) return NextResponse.json({ error: "Use a JPG, PNG or WebP photo." }, { status: 415 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "Photo is larger than 4 MB." }, { status: 413 });

  const upstream = new FormData();
  upstream.append("file", file, file.name || "photo");
  try {
    const data = await api<{ photo: { id: string; url: string; width: number; height: number } }>(
      `/v1/invitations/${id}/photos`,
      { method: "POST", session, formData: upstream },
    );
    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    if (error instanceof ApiError && error.status < 500) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("photo upload failed", error);
    return NextResponse.json({ error: "Upload failed. Please try again." }, { status: 502 });
  }
}
