import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Figtree, Pinyon_Script } from "next/font/google";
import "./globals.css";

const display = Cormorant_Garamond({
  variable: "--ff-display",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
});

const body = Figtree({
  variable: "--ff-body",
  subsets: ["latin", "latin-ext"],
});

const script = Pinyon_Script({
  variable: "--ff-script",
  subsets: ["latin", "latin-ext"],
  weight: "400",
});

export const metadata: Metadata = {
  title: { default: "Gunita", template: "%s · Gunita" },
  description: "Create and share beautiful online invitations for your celebration, with RSVP.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${script.variable} antialiased`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
