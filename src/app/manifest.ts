import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Gunita",
    short_name: "Gunita",
    description: "Beautiful online invitations with RSVP.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#f2ece8",
    theme_color: "#09414c",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
