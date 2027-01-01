import { SITE_URL } from "@/lib/constants/site";
import { parseSiteUrl } from "@/lib/utils/site-url";

const businessUrl = parseSiteUrl(process.env.NEXT_PUBLIC_BUSINESS_SITE_URL);

/** True when sellers, riders and officers have their own address, such as https://business.boutiquestores.ng. */
export const BUSINESS_IS_SEPARATE = businessUrl !== null && businessUrl.host !== new URL(SITE_URL).host;

/** The address business pages are on. The shop's address until NEXT_PUBLIC_BUSINESS_SITE_URL is set. No trailing slash. */
export const BUSINESS_URL = BUSINESS_IS_SEPARATE && businessUrl ? businessUrl.origin : SITE_URL;

/** A full link to a business page, for emails and for links from the shop: `businessLink("/sell")`. */
export function businessLink(path: string): string {
  return `${BUSINESS_URL}${path}`;
}
