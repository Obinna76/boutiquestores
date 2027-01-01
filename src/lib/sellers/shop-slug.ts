/**
 * Words a shop may not use as its link. A shop with one of these names gets "-shop" added.
 * Some are pages or files at the root of the address, such as /sell. The rest are for short links
 * ({name}.boutiquestores.ng): names our own services use, and names that would look like the store itself.
 */
export const RESERVED_SHOP_NAMES: ReadonlySet<string> = new Set([
  "about", "about-us", "account", "admin", "api", "business", "checkout", "collect", "favicon", "icon", "icons", "images",
  "likes", "offers", "orders", "privacy", "returns", "ride", "rider", "robots", "sell", "seller", "shop",
  "sitemap", "terms", "track", "unsubscribe", "visit-us", "error", "not-found", "_next",
  "9ja", "bussiness",
  "www", "mail", "email", "webmail", "smtp", "imap", "pop", "ftp", "cpanel", "autodiscover", "autoconfig", "send", "ns1", "ns2",
  "support", "help", "pay", "payment", "payments", "login", "signin", "secure", "security", "staff", "app", "cdn", "static", "dev", "staging", "test", "status",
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
      const start = RESERVED_SHOP_NAMES.has(base) ? `${base}-shop` : base;
      let slug = start;
      for (let n = 2; used.has(slug); n++) slug = `${start}-${n}`;
      used.add(slug);
      return { ...shop, slug };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}
