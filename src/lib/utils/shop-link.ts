import { SITE_URL } from "@/lib/constants/site";

/** A link from admin to a shop page. Admin can be on another address, so the live site needs the full link. */
export function shopLink(path: string): string {
  return process.env.NODE_ENV === "production" ? `${SITE_URL}${path}` : path;
}
