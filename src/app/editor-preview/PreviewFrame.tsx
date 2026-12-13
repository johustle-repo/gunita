"use client";

import { useEffect, useState } from "react";
import { InvitationView } from "@/components/invitation/InvitationView";
import { publicInvitationSchema, type PublicInvitation } from "@/lib/invitation/schema";

/**
 * Renders the editor's live preview inside an iframe, so the invitation lays
 * out at a real phone or desktop width. Content arrives by postMessage from
 * the editor on the same origin; nothing is fetched or saved here.
 */
export function PreviewFrame() {
  const [invitation, setInvitation] = useState<PublicInvitation | null>(null);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== window.parent) return;
      const data = event.data as { type?: string; invitation?: unknown; scrollTo?: string };
      if (data?.type === "gunita-preview") {
        const parsed = publicInvitationSchema.safeParse(data.invitation);
        if (parsed.success) setInvitation(parsed.data);
      }
      if (data?.type === "gunita-scroll" && typeof data.scrollTo === "string") {
        document.getElementById(data.scrollTo)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    };
    window.addEventListener("message", onMessage);
    window.parent.postMessage({ type: "gunita-preview-ready" }, window.location.origin);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  if (!invitation) return <p className="p-8 text-center text-sm text-ink-soft">Loading preview…</p>;
  return <InvitationView invitation={invitation} demo />;
}
