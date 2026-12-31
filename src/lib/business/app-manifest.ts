import type { MetadataRoute } from "next";

/** The three business workspaces that can be installed as apps. */
export type BusinessAppType = "rider" | "seller" | "collection";

const APPS: Record<BusinessAppType, { name: string; start: string; scope: string }> = {
  rider: { name: "9ja Bshops Rider", start: "/ride", scope: "/ride" },
  seller: { name: "9ja Bshops Seller", start: "/sell/dashboard", scope: "/sell" },
  collection: { name: "9ja Bshops Collection", start: "/collect", scope: "/collect" },
};

/**
 * Web app manifest for one business workspace. The scope stays inside that workspace's own
 * address so its pages open inside the installed app instead of in the browser.
 */
export function businessManifest(type: BusinessAppType): MetadataRoute.Manifest {
  const { name, start, scope } = APPS[type];
  return {
    id: start,
    name,
    short_name: name,
    description: "9ja Bshops business workspace.",
    start_url: start,
    scope,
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

export function manifestResponse(type: BusinessAppType): Response {
  return new Response(JSON.stringify(businessManifest(type)), {
    headers: {
      "Content-Type": "application/manifest+json",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
