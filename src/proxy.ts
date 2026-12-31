import { NextResponse, type NextRequest } from "next/server";
import { shortLinkTarget } from "@/lib/sellers/short-link";
import { parseSiteUrl } from "@/lib/utils/site-url";

const adminHost = parseSiteUrl(process.env.ADMIN_SITE_URL)?.host ?? null;

function isUnder(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/**
 * Two jobs, each off until its setting is filled in:
 * - ADMIN_SITE_URL keeps admin on its own address, so an admin login never shares a browser session with the shop.
 * - NEXT_PUBLIC_SELLER_LINK_DOMAIN sends ada.boutiquestores.ng to the shop at /ada.
 *
 * This only separates the areas: the API routes and
 * Firestore rules are what check that someone is an admin.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const host = request.headers.get("host")?.toLowerCase() ?? "";
  const onAdminHost = host === adminHost;

  if (!onAdminHost) {
    // A temporary redirect, because a shop's link name can change.
    const target = shortLinkTarget(host, pathname, search);
    if (target) return NextResponse.redirect(target, 307);
  }
  if (!adminHost) return NextResponse.next();

  if (!onAdminHost) {
    if (isUnder(pathname, "/api/admin")) return NextResponse.json({ error: "Not found" }, { status: 404 });
    // No page has this address, so it shows the normal 404 page.
    if (isUnder(pathname, "/admin")) return NextResponse.rewrite(new URL("/_/not-found", request.url));
    return NextResponse.next();
  }

  if (isUnder(pathname, "/api")) return NextResponse.next();

  const url = request.nextUrl.clone();
  if (isUnder(pathname, "/admin")) {
    // Old links and bookmarks: /admin/orders/12 is now /orders/12.
    url.pathname = pathname.slice("/admin".length).replace(/^\/*/, "/");
    return NextResponse.redirect(url);
  }
  // The whole of this address is admin, so /orders/12 shows the page in the admin folder.
  url.pathname = pathname === "/" ? "/admin" : `/admin${pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // The admin addresses are listed on their own because the last rule skips anything with a dot in it (files).
  matcher: ["/admin/:path*", "/api/admin/:path*", "/((?!_next/|.*\\..*).*)"],
};
