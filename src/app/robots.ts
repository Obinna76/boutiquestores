import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/constants/site";

/** Lets search engines index the shop, but not the private account, checkout and seller pages. Admin pages are marked "noindex" instead, so this public file does not list them. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/business/profile", "/account", "/checkout", "/orders", "/track", "/rider", "/seller/orders", "/sell/dashboard", "/sell/orders", "/sell/shop", "/sell/profile", "/sell/settings", "/ride/", "/collect/", "/api/"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
