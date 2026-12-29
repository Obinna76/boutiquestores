import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/constants/site";

/** Lets search engines index the shop, but not the private account, checkout, admin and seller pages. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/business", "/account", "/checkout", "/orders", "/track", "/rider", "/seller/orders", "/api/"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
