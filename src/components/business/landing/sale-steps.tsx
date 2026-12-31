"use client";

import { CENTRE_CONFIRM_SCREEN } from "@/components/business/landing/centre-demo";
import { Field, Screen, ScreenButton, ScreenCard, ScreenStatus } from "@/components/business/landing/phone";
import { RIDER_DELIVERY_SCREEN } from "@/components/business/landing/rider-demo";
import type { WalkthroughStep } from "@/components/business/landing/StepWalkthrough";
import { SELLER_EARNINGS_SCREEN, SELLER_PRODUCT_SCREEN } from "@/components/sellers/landing/Walkthrough";

/** One sale from start to finish, across the three businesses. */
export const SALE_STEPS: WalkthroughStep[] = [
  {
    title: "Seller posts",
    text: "Post photos, sizes and prices. We check each product before it goes live.",
    screen: SELLER_PRODUCT_SCREEN,
  },
  {
    title: "Buyer pays securely",
    text: "Buyers pay us through a verified, secured payment page. You don't chase money.",
    screen: (
      <Screen title="Checkout">
        <ScreenCard>
          <p className="text-sm font-bold text-[#111111]">Ankara two-piece set × 1</p>
          <p className="text-xs text-[#6E6A63]">Sold by Example Boutique</p>
        </ScreenCard>
        <Field label="Item price" value="₦18,500" />
        <Field label="Delivery to another state" value="₦5,500" />
        <ScreenButton tone="green">Pay ₦24,000</ScreenButton>
        <ScreenStatus>Status: Paid</ScreenStatus>
      </Screen>
    ),
  },
  {
    title: "Collection centre checks it in",
    text: "Orders going to another state are checked in at the seller's collection centre, then sent on by bus.",
    screen: CENTRE_CONFIRM_SCREEN,
  },
  {
    title: "Rider delivers",
    text: "A rider in the buyer's state takes the order to their door.",
    screen: RIDER_DELIVERY_SCREEN,
  },
  {
    title: "Everyone gets paid",
    text: "The seller receives the sale less our commission, and the rider receives the delivery fee.",
    screen: SELLER_EARNINGS_SCREEN,
  },
];
