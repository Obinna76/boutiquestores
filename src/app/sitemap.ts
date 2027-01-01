import type { MetadataRoute } from "next";
import { CATEGORIES } from "@/lib/constants/store";
import { BUSINESS_IS_SEPARATE } from "@/lib/constants/business-site";
import { SITE_URL } from "@/lib/constants/site";
import { getPublishedProducts } from "@/lib/data/products";
import { isOnGoogle } from "@/lib/seo/structured-data";
import { listApprovedShops } from "@/lib/sellers/shops";
import { shopCategoryHref } from "@/lib/utils/audience";
import { listLivePromotions } from "@/lib/promotions/promotions";

export const revalidate = 3600;

/** Public pages only: home, shop, categories, products an admin has put on Google, shops, offers and the policy pages. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  // A sitemap may only list pages on its own address.
  const businessPages = BUSINESS_IS_SEPARATE ? [] : ["/sell", "/ride", "/collect", "/business"];
  const staticPages = ["", "/shop", "/offers", ...businessPages, "/about", "/visit-us", "/privacy", "/terms", "/returns"].map((path) => ({
    url: `${SITE_URL}${path}`,
    lastModified: now,
  }));

  const categoryPages = CATEGORIES.map((c) => ({ url: `${SITE_URL}${shopCategoryHref(c.slug)}`, lastModified: now }));

  const [products, shops, offers] = await Promise.all([
    getPublishedProducts().catch(() => []),
    listApprovedShops().catch(() => []),
    listLivePromotions().catch(() => []),
  ]);

  return [
    ...staticPages,
    ...categoryPages,
    ...products.filter(isOnGoogle).map((p) => ({
      url: `${SITE_URL}/shop/product/${p.slug}`,
      lastModified: new Date(p.updatedAt || p.createdAt),
    })),
    ...shops.map((s) => ({ url: `${SITE_URL}/${s.slug}`, lastModified: now })),
    ...offers.map((o) => ({ url: `${SITE_URL}/offers/${o.id}`, lastModified: new Date(o.banner.startsAt ?? now) })),
  ];
}
