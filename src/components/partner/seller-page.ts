import type { BackTarget } from "@/components/ui/BackButton";
import { parseProfileSection, PROFILE_SECTIONS } from "@/lib/sellers/profile-sections";

export interface SellerPageInfo {
  /** Shown in the middle of the top bar. */
  title: string;
  /** Set on pages opened from another page. */
  back?: BackTarget;
}

/** The top bar of a seller page. Null on the dashboard's home, which greets the seller instead. */
export function sellerPageFor(pathname: string, params: { get: (key: string) => string | null }): SellerPageInfo | null {
  if (pathname === "/sell/dashboard") {
    const tab = params.get("tab");
    if (tab === "orders") return { title: "Orders" };
    return tab === "products" ? { title: "Products" } : null;
  }
  if (pathname === "/sell/profile") {
    const section = parseProfileSection(params.get("section"));
    if (!section) return { title: "Profile" };
    const title = PROFILE_SECTIONS[section];
    return { title, back: { title, fallback: "/sell/profile" } };
  }
  if (pathname.startsWith("/sell/orders/")) return { title: "Order", back: { title: "Order", fallback: "/sell/dashboard?tab=orders" } };
  return pathname === "/sell" ? { title: "Application" } : null;
}
