import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/AuthShell";
import { VerifyForm } from "./VerifyForm";

export const metadata: Metadata = { title: "Confirm sign-in", robots: { index: false } };

async function TokenForm({ searchParams }: { searchParams: PageProps<"/auth/verify">["searchParams"] }) {
  const token = (await searchParams).token;
  return <VerifyForm token={typeof token === "string" ? token : ""} />;
}

export default function VerifyPage(props: PageProps<"/auth/verify">) {
  return (
    <AuthShell title="Almost there" subtitle="Press continue to confirm your email and sign in.">
      <Suspense fallback={<div className="h-12" />}>
        <TokenForm searchParams={props.searchParams} />
      </Suspense>
    </AuthShell>
  );
}
