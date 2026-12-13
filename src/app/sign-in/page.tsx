import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/AuthShell";
import { SignInForm } from "@/components/auth/AuthForms";

export const metadata: Metadata = { title: "Sign in" };

async function Form({ searchParams }: { searchParams: PageProps<"/sign-in">["searchParams"] }) {
  const { expired } = await searchParams;
  return <SignInForm expired={expired === "1"} />;
}

export default function SignInPage(props: PageProps<"/sign-in">) {
  return (
    <AuthShell title="Sign in" subtitle="We'll email you a link — no password needed.">
      <Suspense fallback={<SignInForm />}>
        <Form searchParams={props.searchParams} />
      </Suspense>
    </AuthShell>
  );
}
