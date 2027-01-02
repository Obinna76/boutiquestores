import { SITE_URL } from "@/lib/constants/site";
import { RESERVED_SHOP_NAMES } from "@/lib/sellers/shop-slug";

/** Seller short links live under this domain: ada.boutiquestores.ng. Unset turns them off. */
const LINK_DOMAIN = process.env.NEXT_PUBLIC_SELLER_LINK_DOMAIN?.trim().toLowerCase() || null;

/** Names that open one of our own pages: sell.boutiquestores.ng is the page for sellers. */
const PAGE_NAMES: ReadonlyMap<string, string> = new Map([["sell", "/sell"]]);

/** The longest name one part of a web address can have. */
const MAX_LABEL = 63;

/** The link a seller shares. A short link when they are on, otherwise the shop's normal address. */
export function shopShareUrl(slug: string): string {
  if (!LINK_DOMAIN || slug.length > MAX_LABEL) return `${SITE_URL}/${slug}`;
  return `${new URL(SITE_URL).protocol}//${slug}.${LINK_DOMAIN}`;
}

/**
 * Where a visit to {name}.boutiquestores.ng goes, or null when `host` is not a short link address.
 * Everything moves to the main address, so customers keep one login and one bag.
 * Check for the admin address before calling this.
 */
export function shortLinkTarget(host: string, pathname: string, search: string): URL | null {
  if (!LINK_DOMAIN || host === new URL(SITE_URL).host || !host.endsWith(`.${LINK_DOMAIN}`)) return null;
  const name = host.slice(0, -LINK_DOMAIN.length - 1);
  const isShop = !name.includes(".") && !RESERVED_SHOP_NAMES.has(name);
  const target = new URL(SITE_URL);
  const home = PAGE_NAMES.get(name) ?? (isShop ? `/${name}` : "/");
  target.pathname = pathname === "/" ? home : pathname;
  target.search = search;
  return target;
}
