import "server-only";
import { SITE_URL } from "@/lib/constants/site";
import { parseSiteUrl } from "@/lib/utils/site-url";

const adminUrl = parseSiteUrl(process.env.ADMIN_SITE_URL);

/** True when admin runs on its own address, such as https://admin.boutiquestores.ng. */
export const ADMIN_IS_SEPARATE = adminUrl !== null;

/** The admin home page, for links in emails. */
export const ADMIN_URL = adminUrl?.origin ?? `${SITE_URL}/admin`;
