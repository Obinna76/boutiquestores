"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { BUSINESS_IS_SEPARATE, businessLink } from "@/lib/constants/business-site";
import { useAccountStore } from "@/lib/store/account-store";
import { fetchMyRider } from "@/lib/riders/client";
import { fetchMySeller } from "@/lib/sellers/client";
import { fetchMyOfficer } from "@/lib/officers/client";

/** Customer-only pages. Partners who open these are sent to their own workspace. */
const CUSTOMER_PREFIXES = ["/account", "/likes", "/track", "/orders"];

function isCustomerPage(pathname: string): boolean {
  return CUSTOMER_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/** Sends a signed-in rider, seller or collection officer from a customer page to their workspace. */
export function PartnerRedirect() {
  const pathname = usePathname();
  const router = useRouter();
  const isPartner = useAccountStore((s) => s.isPartner);

  useEffect(() => {
    if (!isPartner || !isCustomerPage(pathname)) return;
    let active = true;
    Promise.all([
      fetchMyRider().catch(() => null),
      fetchMySeller().catch(() => null),
      fetchMyOfficer().catch(() => null),
    ]).then(([rider, seller, officer]) => {
      if (!active) return;
      const workspaces = [
        rider && "/ride",
        seller && "/sell/dashboard",
        officer && "/collect",
      ].filter((href): href is string => typeof href === "string");
      if (workspaces.length === 0) return;
      // One role goes straight to its workspace; more than one goes to the partner chooser.
      const path = workspaces.length === 1 ? workspaces[0] : "/business";
      // The router cannot open a page on another address.
      if (BUSINESS_IS_SEPARATE) window.location.replace(businessLink(path));
      else router.replace(path);
    });
    return () => {
      active = false;
    };
  }, [pathname, isPartner, router]);

  return null;
}
