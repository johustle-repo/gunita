import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/AuthShell";
import { SignUpForm } from "@/components/auth/AuthForms";

export const metadata: Metadata = { title: "Create account" };

async function Form({ searchParams }: { searchParams: PageProps<"/sign-up">["searchParams"] }) {
  const { email } = await searchParams;
  return <SignUpForm defaultEmail={typeof email === "string" ? email.slice(0, 254) : undefined} />;
}

export default function SignUpPage(props: PageProps<"/sign-up">) {
  return (
    <AuthShell title="Create your account" subtitle="Make beautiful invitations and collect RSVPs — free.">
      <Suspense fallback={<SignUpForm />}>
        <Form searchParams={props.searchParams} />
      </Suspense>
    </AuthShell>
  );
}
