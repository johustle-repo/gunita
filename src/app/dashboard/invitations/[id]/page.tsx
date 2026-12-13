import type { Metadata } from "next";
import { EditorLoader } from "@/components/editor/EditorLoader";
import { requireUser } from "@/lib/auth/session";
import { invitationUrl } from "@/lib/env";
import { loadInvitation } from "@/lib/invitations/server";

export const metadata: Metadata = { title: "Edit invitation", robots: { index: false } };
// Signed-in only: the whole page depends on the session.
export const instant = false;

export default async function EditInvitationPage({ params }: PageProps<"/dashboard/invitations/[id]">) {
  const { session } = await requireUser();
  const { id } = await params;
  const invitation = await loadInvitation(session, id);
  return <EditorLoader key={invitation.id} initial={invitation} publicUrl={invitationUrl(invitation.publicId)} />;
}
