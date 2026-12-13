import "server-only";

/**
 * Best-effort client IP for rate limiting. On Vercel, x-forwarded-for is set
 * by the platform; locally it is usually missing.
 */
export function clientIp(headers: Headers): string | undefined {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip") || undefined;
}
