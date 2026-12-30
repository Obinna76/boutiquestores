import { parseReferralCode } from "@/lib/referrals/model";

/** Staff and partner areas, except the public pages /sell, /ride and /collect. These are not shop visits, and their addresses hold order and seller ids. */
const NOT_COUNTED = /^\/(admin|business)(\/|$)|^\/(sell|ride|collect|rider|seller)\/./;

/**
 * The page address as it may be sent to analytics, or null to not count the page at all.
 * Order codes are masked, and everything after "?" is dropped except campaign tags (utm_...),
 * because those parts carry order codes, unsubscribe keys and search text.
 */
export function analyticsUrl(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (NOT_COUNTED.test(url.pathname)) return null;

  url.pathname = url.pathname.replace(/^\/orders\/[^/]+/, "/orders/order");
  // Referral links (/ADA7K2) carry a person's name.
  if (parseReferralCode(url.pathname) && url.pathname.lastIndexOf("/") === 0) url.pathname = "/invite";
  for (const key of [...url.searchParams.keys()]) {
    if (!key.startsWith("utm_")) url.searchParams.delete(key);
  }
  url.hash = "";
  return url.toString();
}
