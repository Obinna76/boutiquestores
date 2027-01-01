/** The pages for sellers, riders and collection officers. */
const BUSINESS_PATHS = ["/business", "/sell", "/ride", "/collect"];

function isUnder(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export type BusinessRoute =
  /** Send the visitor to this address. */
  | { action: "redirect"; url: URL }
  /** Show this page without changing the address. */
  | { action: "rewrite"; pathname: string }
  /** The request is on the business address and needs nothing. */
  | { action: "show" };

/**
 * Keeps business pages on the business address and everything else on the shop's address.
 * Returns null when the request has nothing to do with the business address.
 * API calls are never moved, because each page calls the API on its own address.
 */
export function businessRoute(
  sites: { shop: string; business: string },
  host: string,
  pathname: string,
  search: string,
): BusinessRoute | null {
  const shop = new URL(sites.shop);
  const business = new URL(sites.business);
  const to = (site: URL): BusinessRoute => {
    const url = new URL(site);
    url.pathname = pathname;
    url.search = search;
    return { action: "redirect", url };
  };

  // A common misspelling.
  if (business.host.startsWith("business.") && host === business.host.replace("business.", "bussiness.")) return to(business);

  const isBusinessPage = BUSINESS_PATHS.some((prefix) => isUnder(pathname, prefix));
  if (host === business.host) {
    if (pathname === "/") return { action: "rewrite", pathname: "/business" };
    return isBusinessPage || isUnder(pathname, "/api") ? { action: "show" } : to(shop);
  }
  return host === shop.host && isBusinessPage ? to(business) : null;
}
