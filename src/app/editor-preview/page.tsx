import type { Metadata } from "next";
import { PreviewFrame } from "./PreviewFrame";

export const metadata: Metadata = { title: "Preview", robots: { index: false, follow: false } };

export default function EditorPreviewPage() {
  return <PreviewFrame />;
}
