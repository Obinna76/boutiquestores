import type { NextConfig } from "next";
import { parseSiteUrl } from "./src/lib/utils/site-url";

const nextConfig: NextConfig = {
  env: {
    // On its own address, admin's pages do not repeat "/admin". See src/lib/utils/admin-path.ts and src/proxy.ts.
    NEXT_PUBLIC_ADMIN_BASE: parseSiteUrl(process.env.ADMIN_SITE_URL) ? "" : "/admin",
  },
  experimental: {
    turbopackPluginRuntimeStrategy: "forceWorkerThreads",
  },
  // Read from disk when a shop's link preview image is drawn. See src/lib/sellers/share-card-image.tsx.
  outputFileTracingIncludes: {
    "/shop-card/*": ["./assets/share/**/*", "./assets/fonts/**/*"],
  },
  async redirects() {
    // Old workspace addresses keep working, including the installed apps' manifests and seller order pages.
    return [
      // Order emails sent before this was corrected link to /track-order.
      // The settings were once at /sell/profile, so old links to one of their sections still work.
      { source: "/sell/profile", has: [{ type: "query" as const, key: "section" }], destination: "/sell/settings", permanent: false },
      { source: "/ride/profile", has: [{ type: "query" as const, key: "section" }], destination: "/ride/settings", permanent: false },
      { source: "/collect/profile", has: [{ type: "query" as const, key: "section" }], destination: "/collect/settings", permanent: false },
      { source: "/track-order", destination: "/track", permanent: true },
      { source: "/about-us", destination: "/about", permanent: true },
      // Old rider and seller workspace pages, deleted from the app, keep working through these redirects.
      { source: "/rider", destination: "/ride", permanent: true },
      { source: "/rider/:path*", destination: "/ride/:path*", permanent: true },
      { source: "/seller", destination: "/sell/dashboard", permanent: true },
      { source: "/seller/orders/:orderId", destination: "/sell/orders/:orderId", permanent: true },
      // Old seller shop links (/seller/{name}) now live at /{name}. /seller itself and /seller/orders stay.
      { source: "/seller/:slug((?!orders$)[^/]+)", destination: "/:slug", permanent: true },
      { source: "/business/seller/manifest.webmanifest", destination: "/sell/manifest.webmanifest", permanent: true },
      { source: "/business/rider/manifest.webmanifest", destination: "/ride/manifest.webmanifest", permanent: true },
      { source: "/business/collection/manifest.webmanifest", destination: "/collect/manifest.webmanifest", permanent: true },
      { source: "/business/seller/orders/:orderId", destination: "/sell/orders/:orderId", permanent: true },
      { source: "/business/seller", destination: "/sell/dashboard", permanent: true },
      { source: "/business/seller/:path*", destination: "/sell/dashboard", permanent: true },
      { source: "/business/rider", destination: "/ride", permanent: true },
      { source: "/business/rider/:path*", destination: "/ride/:path*", permanent: true },
      { source: "/business/collection", destination: "/collect", permanent: true },
      { source: "/business/collection/:path*", destination: "/collect/:path*", permanent: true },
    ];
  },
  images: {
    // Cloudinary URLs are already transformed (see src/lib/cloudinary/image.ts) and
    // catalog files are pre-generated, so Vercel's image optimizer would only re-process
    // them and burn the free 5,000 transformations quota.
    unoptimized: true,
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
    ],
  },
};

export default nextConfig;
