import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    turbopackPluginRuntimeStrategy: "forceWorkerThreads",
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
