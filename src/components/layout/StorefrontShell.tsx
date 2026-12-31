"use client";

import { usePathname } from "next/navigation";
import { Navbar } from "@/components/layout/Navbar";
import { StoreNotice } from "@/components/layout/StoreNotice";
import { Footer } from "@/components/layout/Footer";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { AuthModal } from "@/components/account/AuthModal";
import { WelcomeModal } from "@/components/account/WelcomeModal";
import { SupportChat } from "@/components/support/SupportChat";

/**
 * The frame around every customer page. Only the shop layout uses it: business and admin have their own frames.
 * `topStrip` sits inside the sticky navbar, under the main navigation row. Shop listing pages only.
 * `belowHeader` sits in the page itself, under the navbar, and scrolls away with the page.
 */
export function StorefrontShell({
  children,
  topStrip,
  belowHeader,
}: {
  children: React.ReactNode;
  topStrip?: React.ReactNode;
  belowHeader?: React.ReactNode;
}) {
  const pathname = usePathname();
  // /shop and its category pages (/shop/shoes), but not product pages (/shop/product/...).
  const isShopListing = /^\/shop(\/[^/]+)?$/.test(pathname);

  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink">
      <StoreNotice />
      <Navbar strip={isShopListing ? topStrip : undefined} />
      {belowHeader}
      <div className="flex-1">{children}</div>
      <Footer />
      <CartDrawer />
      <AuthModal />
      <WelcomeModal />
      <SupportChat />
    </div>
  );
}
