import { NextResponse, type NextRequest } from "next/server";
import { SITE_URL } from "@/lib/constants/site";
import { parseSiteUrl } from "@/lib/utils/site-url";

const adminHost = parseSiteUrl(process.env.ADMIN_SITE_URL)?.host ?? null;

function isUnder(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/**
 * Keeps admin on its own address, so an admin login never shares a browser session with the shop.
 * Does nothing until ADMIN_SITE_URL is set. This only separates the areas: the API routes and
 * Firestore rules are what check that someone is an admin.
 */
export function proxy(request: NextRequest) {
  if (!adminHost) return NextResponse.next();

  const { pathname, search } = request.nextUrl;
  const onAdminHost = request.headers.get("host")?.toLowerCase() === adminHost;

  if (!onAdminHost) {
    if (isUnder(pathname, "/api/admin")) return NextResponse.json({ error: "Not found" }, { status: 404 });
    // No page has this address, so it shows the normal 404 page.
    if (isUnder(pathname, "/admin")) return NextResponse.rewrite(new URL("/_/not-found", request.url));
    return NextResponse.next();
  }

  if (pathname === "/") return NextResponse.redirect(new URL("/admin", `${request.nextUrl.protocol}//${adminHost}`));
  if (isUnder(pathname, "/admin") || isUnder(pathname, "/api")) return NextResponse.next();
  return NextResponse.redirect(new URL(`${pathname}${search}`, SITE_URL));
}

export const config = {
  // The admin addresses are listed on their own because the last rule skips anything with a dot in it (files).
  matcher: ["/admin/:path*", "/api/admin/:path*", "/((?!_next/|.*\\..*).*)"],
};
