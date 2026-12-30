"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { Navbar } from "@/components/layout/Navbar";
import { StoreNotice } from "@/components/layout/StoreNotice";
import { Footer } from "@/components/layout/Footer";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { AuthModal } from "@/components/account/AuthModal";
import { WelcomeModal } from "@/components/account/WelcomeModal";
import { SupportChat } from "@/components/support/SupportChat";
import { useAccountStore } from "@/lib/store/account-store";
import { isPrivateWorkspacePath, isWorkspacePath } from "@/lib/business/workspaces";

/**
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
  const isAdminRoute = pathname.startsWith("/admin");
  const status = useAccountStore((s) => s.status);
  // The business hub and profile pages always use the partner header. A workspace does once the person is signed in.
  const isPartnerRoute =
    pathname.startsWith("/business") ||
    (isWorkspacePath(pathname) && status === "signed_in") ||
    (isPrivateWorkspacePath(pathname) && status === "loading");
  // /shop and its category pages (/shop/shoes), but not product pages (/shop/product/...).
  const isShopListing = /^\/shop(\/[^/]+)?$/.test(pathname);

  useEffect(() => useAccountStore.getState().init(), []);

  if (isAdminRoute) {
    return <div className="min-h-screen bg-[#F7F5F2] text-ink">{children}</div>;
  }

  // Partner workspaces (riders, sellers, collection officers) have their own top nav, no storefront chrome.
  if (isPartnerRoute) {
    return (
      <>
        {children}
        <AuthModal />
      </>
    );
  }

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
