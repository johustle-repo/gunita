"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { api, ApiError } from "@/lib/api/client";
import { clientIp } from "@/lib/request-ip";
import { clearSessionCookie, getSessionToken, setSessionCookie, type SessionUser } from "./session";

export type AuthFormState = {
  status: "idle" | "sent" | "error";
  message?: string;
  field?: "email" | "displayName" | "agree";
  email?: string;
  displayName?: string;
};

const emailSchema = z.email().max(254);

async function sendLink(body: Record<string, unknown>): Promise<AuthFormState | null> {
  try {
    await api("/v1/auth/request-link", { method: "POST", body: { ...body, clientIp: clientIp(await headers()) } });
    return null;
  } catch (error) {
    if (error instanceof ApiError && error.status === 429) {
      return { status: "error", message: "Too many requests. Please try again in a few minutes." };
    }
    console.error("request-link failed", error);
    return { status: "error", message: "We couldn't send the email. Please try again." };
  }
}

/** Sign in: always reports "sent" so the form never reveals which emails have accounts. */
export async function requestSignIn(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const email = emailSchema.safeParse(String(form.get("email") ?? "").trim().toLowerCase());
  if (!email.success) return { status: "error", field: "email", message: "Please enter a valid email address." };
  const failed = await sendLink({ email: email.data, intent: "signin" });
  return failed ? { ...failed, email: email.data } : { status: "sent", email: email.data };
}

/** Create account: name + email; the account is created when the emailed link is confirmed. */
export async function requestSignUp(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const displayName = String(form.get("displayName") ?? "").trim().slice(0, 120);
  const rawEmail = String(form.get("email") ?? "").trim().toLowerCase();
  const keep = { displayName, email: rawEmail };
  if (!displayName) return { status: "error", field: "displayName", message: "Please enter your name.", ...keep };
  const email = emailSchema.safeParse(rawEmail);
  if (!email.success) return { status: "error", field: "email", message: "Please enter a valid email address.", ...keep };
  if (form.get("agree") !== "on") {
    return { status: "error", field: "agree", message: "Please agree to the privacy notice to continue.", ...keep };
  }
  const failed = await sendLink({ email: email.data, intent: "signup", displayName });
  return failed ? { ...failed, ...keep } : { status: "sent", email: email.data, displayName };
}

export type VerifyState = { status: "idle" | "error"; message?: string };

/**
 * Exchanges the emailed token for a session. Runs on a button press, not on
 * page load, so email link scanners that open links cannot use up the token.
 */
export async function verifyMagicLink(_prev: VerifyState, form: FormData): Promise<VerifyState> {
  const token = String(form.get("token") ?? "");
  const invalid: VerifyState = { status: "error", message: "This link is invalid or has expired. Please request a new one." };
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return invalid;
  try {
    const result = await api<{ sessionToken: string; expiresAt: string; user: SessionUser; created: boolean }>(
      "/v1/auth/verify",
      { method: "POST", body: { token } },
    );
    await setSessionCookie(result.sessionToken, result.expiresAt);
  } catch (error) {
    if (error instanceof ApiError && error.status === 400) return invalid;
    console.error("verify failed", error);
    return { status: "error", message: "Something went wrong while signing you in. Please try again." };
  }
  redirect("/dashboard");
}

export async function signOut() {
  const session = await getSessionToken();
  if (session) {
    await api("/v1/auth/logout", { method: "POST", session }).catch(() => undefined);
  }
  await clearSessionCookie();
  redirect("/sign-in");
}
