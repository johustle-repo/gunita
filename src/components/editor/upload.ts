import type { Photo } from "@/lib/invitation/schema";

const MAX_EDGE = 2400;
export const MAX_PHOTOS = 20;

/**
 * Shrinks a photo in the browser before upload (keeps uploads small on mobile
 * data and under the 4 MB limit). Returns a JPEG.
 */
async function shrink(file: File): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("This photo format isn't supported here. Please use a JPG or PNG.");
  }
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  for (const quality of [0.86, 0.75, 0.6]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (blob && blob.size <= 3.8 * 1024 * 1024) return blob;
  }
  throw new Error("This photo is too large even after resizing.");
}

/** Resizes and uploads one photo; the caller adds it to the invitation's content. */
export async function uploadPhoto(invitationId: number, file: File, alt = ""): Promise<Photo> {
  const blob = await shrink(file);
  const form = new FormData();
  form.append("file", blob, file.name.replace(/\.[^.]+$/, "") + ".jpg");
  const response = await fetch(`/api/invitations/${invitationId}/photos`, { method: "POST", body: form });
  const data = (await response.json().catch(() => ({}))) as { photo?: { id: string; url: string }; error?: string };
  if (!response.ok || !data.photo) throw new Error(data.error ?? "Upload failed. Please try again.");
  return { id: data.photo.id, url: data.photo.url, alt, focalX: 50, focalY: 50 };
}
