/**
 * Words a shop may not use as its link, because the site already has pages or files with these names
 * at the root of the address (for example /sell, /ride, /shop). A shop with one of these names gets "-shop" added.
 */
const RESERVED = new Set([
  "account", "admin", "api", "business", "checkout", "collect", "favicon", "icon", "icons", "images",
  "likes", "offers", "orders", "privacy", "returns", "ride", "rider", "robots", "sell", "seller", "shop",
  "sitemap", "terms", "track", "unsubscribe", "visit-us", "error", "not-found", "_next",
]);

/** "Ada's Styles & Co." -> "adas-styles-co" */
export function slugifyShopName(name: string): string {
  const slug = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "shop";
}

/**
 * Gives every shop a unique link name. Shops are taken in order of their id so the
 * same shop keeps the same link; a repeated name gets "-2", "-3", and so on.
 */
export function assignShopSlugs<T extends { id: string; name: string }>(shops: T[]): Array<T & { slug: string }> {
  const used = new Set<string>();
  return [...shops]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((shop) => {
      const base = slugifyShopName(shop.name);
      const start = RESERVED.has(base) ? `${base}-shop` : base;
      let slug = start;
      for (let n = 2; used.has(slug); n++) slug = `${start}-${n}`;
      used.add(slug);
      return { ...shop, slug };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}
