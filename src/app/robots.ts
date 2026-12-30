import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/constants/site";

/** Lets search engines index the shop, but not the private account, checkout, admin and seller pages. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/business/profile", "/account", "/checkout", "/orders", "/track", "/rider", "/seller/orders", "/sell/dashboard", "/sell/orders", "/sell/profile", "/ride/", "/collect/", "/api/"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
