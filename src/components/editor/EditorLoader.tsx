"use client";

import dynamic from "next/dynamic";
import type { HostInvitation } from "@/lib/invitations/types";

// The editor relies on browser-only APIs (local storage backup, iframe preview),
// so it is rendered in the browser only.
const Editor = dynamic(() => import("./Editor").then((m) => m.Editor), {
  ssr: false,
  loading: () => <p className="p-10 text-center text-ink-soft">Loading editor…</p>,
});

export function EditorLoader(props: { initial: HostInvitation; publicUrl: string }) {
  return <Editor {...props} />;
}
