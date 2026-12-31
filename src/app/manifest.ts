import type { MetadataRoute } from "next";

export const dynamic = "force-static";

/** Lets customers install the store on their phone as "9ja Bshops", with the store icon. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "9ja Bshops",
    short_name: "9ja Bshops",
    description: "Fashion, shoes, bags and accessories from boutiques across Nigeria.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F7F5F2",
    theme_color: "#111111",
    icons: [
      { src: "/icons/app-icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/app-icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/app-icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
