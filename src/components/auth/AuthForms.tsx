"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestSignIn, requestSignUp, type AuthFormState } from "@/lib/auth/actions";

const input =
  "mt-1.5 block w-full rounded-lg border border-line bg-paper px-3.5 py-3 text-base aria-[invalid=true]:border-red-600";
/** Set only in local development, where emails go to Mailpit instead of real inboxes. */
const devMailUrl = process.env.NEXT_PUBLIC_DEV_MAIL_URL;

const primary =
  "w-full rounded-full bg-ink px-6 py-3 font-semibold text-paper hover:opacity-90 disabled:opacity-60";

function SentNotice({ email, signUp }: { email?: string; signUp: boolean }) {
  return (
    <div role="status" className="rounded-2xl border border-line bg-paper p-6 text-left">
      <p className="font-display text-2xl">Check your email</p>
      <p className="mt-2 leading-relaxed text-ink-soft">
        We sent a link to <strong className="text-ink">{email}</strong>.{" "}
        {signUp ? "Open it to confirm your email and finish creating your account." : "Open it to sign in."} It expires
        in 15 minutes. Not in your inbox? Check Spam or Promotions.
      </p>
      {devMailUrl ? (
        <p className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900">
          <strong>Local development:</strong> emails are not delivered to real inboxes. Open{" "}
          <a href={devMailUrl} target="_blank" rel="noreferrer" className="font-medium underline">
            the local inbox ({devMailUrl.replace(/^https?:\/\//, "")})
          </a>{" "}
          to find it.
        </p>
      ) : null}
    </div>
  );
}

function FieldError({ id, state, field }: { id: string; state: AuthFormState; field: AuthFormState["field"] }) {
  if (state.status !== "error" || state.field !== field) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 text-sm text-red-700">
      {state.message}
    </p>
  );
}

function FormError({ state }: { state: AuthFormState }) {
  if (state.status !== "error" || state.field) return null;
  return (
    <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
      {state.message}
    </p>
  );
}

export function SignInForm({ expired }: { expired?: boolean }) {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(requestSignIn, { status: "idle" });
  if (state.status === "sent") return <SentNotice email={state.email} signUp={false} />;
  const emailInvalid = state.status === "error" && state.field === "email";
  return (
    <form action={action} className="space-y-4 text-left" noValidate>
      {expired ? (
        <p className="rounded-lg bg-paper-warm px-4 py-3 text-sm">Your session has ended. Please sign in again.</p>
      ) : null}
      <FormError state={state} />
      <div>
        <label htmlFor="email" className="text-sm font-medium">
          Email address
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          defaultValue={state.email}
          aria-invalid={emailInvalid || undefined}
          aria-describedby={emailInvalid ? "email-error" : undefined}
          className={input}
        />
        <FieldError id="email-error" state={state} field="email" />
      </div>
      <button type="submit" disabled={pending} className={primary}>
        {pending ? "Sending…" : "Email me a sign-in link"}
      </button>
      <p className="text-center text-sm text-ink-soft">
        New to Gunita?{" "}
        <Link href="/sign-up" className="font-medium text-ink underline underline-offset-4">
          Create an account
        </Link>
      </p>
    </form>
  );
}

export function SignUpForm({ defaultEmail }: { defaultEmail?: string }) {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(requestSignUp, {
    status: "idle",
    email: defaultEmail,
  });
  if (state.status === "sent") return <SentNotice email={state.email} signUp />;
  const invalid = (field: AuthFormState["field"]) => (state.status === "error" && state.field === field) || undefined;
  return (
    <form action={action} className="space-y-4 text-left" noValidate>
      <FormError state={state} />
      <div>
        <label htmlFor="displayName" className="text-sm font-medium">
          Your name
        </label>
        <input
          id="displayName"
          name="displayName"
          autoComplete="name"
          maxLength={120}
          required
          defaultValue={state.displayName}
          aria-invalid={invalid("displayName")}
          aria-describedby={invalid("displayName") ? "name-error" : undefined}
          className={input}
        />
        <FieldError id="name-error" state={state} field="displayName" />
      </div>
      <div>
        <label htmlFor="email" className="text-sm font-medium">
          Email address
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          defaultValue={state.email}
          aria-invalid={invalid("email")}
          aria-describedby={invalid("email") ? "email-error" : undefined}
          className={input}
        />
        <FieldError id="email-error" state={state} field="email" />
      </div>
      <div>
        <label className="flex items-start gap-3 text-sm leading-relaxed">
          <input
            type="checkbox"
            name="agree"
            className="mt-1 h-4 w-4 accent-[var(--ink)]"
            aria-invalid={invalid("agree")}
            aria-describedby={invalid("agree") ? "agree-error" : undefined}
          />
          <span>
            I agree to the{" "}
            <Link href="/privacy" target="_blank" className="underline underline-offset-4">
              privacy notice
            </Link>
            .
          </span>
        </label>
        <FieldError id="agree-error" state={state} field="agree" />
      </div>
      <button type="submit" disabled={pending} className={primary}>
        {pending ? "Sending…" : "Create account"}
      </button>
      <p className="text-xs leading-relaxed text-ink-soft">
        No password needed — we&apos;ll email you a link to confirm your address. Gunita is free.
      </p>
      <p className="text-center text-sm text-ink-soft">
        Already have an account?{" "}
        <Link href="/sign-in" className="font-medium text-ink underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </form>
  );
}
