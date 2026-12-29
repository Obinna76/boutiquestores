/** The store's address, used in emails, share images, the sitemap and payment redirects. No trailing slash. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.boutiquestores.ng").replace(/\/$/, "");
