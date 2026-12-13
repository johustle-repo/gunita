import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { api, ApiError } from "@/lib/api/client";

const secure = process.env.NODE_ENV === "production";
/** __Host- cookies must be Secure, path=/, and cannot be read by subdomains. */
export const SESSION_COOKIE = secure ? "__Host-gunita_session" : "gunita_session";

export type SessionUser = { email: string; displayName: string | null };

export async function getSessionToken(): Promise<string | undefined> {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}

export async function setSessionCookie(token: string, expiresAt: string) {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    expires: new Date(expiresAt),
  });
}

export async function clearSessionCookie() {
  (await cookies()).delete(SESSION_COOKIE);
}

/** The signed-in host, or a redirect to the sign-in page. */
export async function requireUser(): Promise<{ user: SessionUser; session: string }> {
  const session = await getSessionToken();
  if (!session) redirect("/sign-in");
  try {
    const { user } = await api<{ user: SessionUser }>("/v1/me", { session });
    return { user, session };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/sign-in?expired=1");
    throw error;
  }
}
