"use client";

import { Copy, Home, Package, Settings, Wallet } from "lucide-react";
import { AppPreview, type PreviewTab } from "@/components/business/landing/AppPreview";
import { Row, RowHeading, ScreenButton, Stat } from "@/components/business/landing/phone";

const TABS: PreviewTab[] = [
  {
    key: "dashboard",
    label: "Dashboard",
    icon: Home,
    screen: (
      <>
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Sales today" value="₦74,000" />
          <Stat icon={Wallet} label="Your earnings" value="₦70,300" />
          <Stat label="Orders to pack" value="3" tone="alert" />
          <Stat label="Products live" value="12" />
        </div>
        <RowHeading>Waiting for you</RowHeading>
        <Row title="Ankara two-piece set × 1" meta="Paid · pack within 48 hrs" />
        <Row title="Denim jacket × 2" meta="Packed · waiting for pickup" />
      </>
    ),
  },
  {
    key: "products",
    label: "Products",
    icon: Package,
    screen: (
      <>
        <Row title="Ankara two-piece set" meta="₦18,500 · 12 in stock · Live" />
        <Row title="Leather tote bag" meta="₦32,000 · 4 in stock · Live" />
        <Row title="Men's linen shirt" meta="₦12,000 · Waiting for review" />
        <ScreenButton>+ Add product</ScreenButton>
      </>
    ),
  },
  {
    key: "settings",
    label: "Settings",
    icon: Settings,
    screen: (
      <>
        <div className="rounded-xl border border-[#E6E1D8] bg-white p-3">
          <p className="text-[10px] font-semibold text-[#6E6A63]">Your shop link</p>
          <p className="mt-1 truncate text-[11px] text-[#111111]">boutiquestores.ng/example-boutique</p>
          <div className="mt-2 flex w-fit items-center gap-1 rounded-full bg-[#111111] px-3 py-1.5 text-[10px] font-bold text-white">
            <Copy className="h-3 w-3" aria-hidden /> Copy
          </div>
        </div>
        <Row title="Payout account" meta="Bank account verified · paid after each sale is complete" />
        <Row title="Commission" meta="5% of item price · delivery fees not included" />
      </>
    ),
  },
];

/** A tappable picture of the seller workspace. */
export function SellerAppPreview() {
  return <AppPreview title="Seller workspace" label="Example of the seller app" tabs={TABS} />;
}
