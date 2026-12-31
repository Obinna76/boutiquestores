"use client";

import { CheckCircle2 } from "lucide-react";
import { Field, Screen, ScreenCard } from "@/components/business/landing/phone";
import { StepWalkthrough, type WalkthroughStep } from "@/components/business/landing/StepWalkthrough";

export const SELLER_PRODUCT_SCREEN = (
  <Screen title="New product">
    <div className="flex gap-2">
      <div className="h-20 w-20 rounded-xl bg-[#E8D9C4]" />
      <div className="h-20 w-20 rounded-xl bg-[#CFDCCB]" />
      <div className="h-20 w-20 rounded-xl bg-[#D9D3EA]" />
    </div>
    <Field label="Product name" value="Ankara two-piece set" />
    <Field label="Price" value="₦18,500" />
    <Field label="Stock" value="12 pieces" />
    <div className="mt-4 rounded-xl bg-[#111111] py-3 text-center text-xs font-bold text-white">Send for review</div>
  </Screen>
);

export const SELLER_EARNINGS_SCREEN = (
  <Screen title="Earnings">
    <ScreenCard>
      <p className="text-xs text-[#6E6A63]">Sale ₦18,500 · commission 5%</p>
      <p className="mt-1 text-2xl font-extrabold text-[#0B3D2E]">₦17,575</p>
      <p className="text-xs text-[#6E6A63]">Paid to your bank account</p>
    </ScreenCard>
  </Screen>
);

const STEPS: WalkthroughStep[] = [
  {
    title: "Register free",
    text: "Create a business account, add your shop details, bank account and a live selfie.",
    screen: (
      <Screen title="Create your shop">
        <Field label="Business name" value="Example Boutique" />
        <Field label="State" value="Lagos" />
        <Field label="Bank account" value="•••• 4821 (verified name)" />
        <div className="mt-4 rounded-xl bg-[#0B3D2E] py-3 text-center text-xs font-bold text-white">Submit application</div>
      </Screen>
    ),
  },
  {
    title: "Post your products",
    text: "Add photos, sizes, colours, prices and stock. Each product is checked before it goes live.",
    screen: SELLER_PRODUCT_SCREEN,
  },
  {
    title: "Get approved",
    text: "The admin approves your shop. Once approved, your products appear to buyers across Nigeria.",
    screen: (
      <Screen title="Approval">
        <ScreenCard>
          <p className="text-xs font-bold text-[#4D4942]">Your shop</p>
          <p className="mt-1 flex items-center gap-2 text-sm font-bold text-emerald-700">
            <CheckCircle2 className="h-4 w-4" aria-hidden /> Approved
          </p>
        </ScreenCard>
        <ScreenCard>
          <p className="text-xs font-bold text-[#4D4942]">Product</p>
          <p className="mt-1 text-sm text-[#111111]">Ankara two-piece set · Live</p>
        </ScreenCard>
      </Screen>
    ),
  },
  {
    title: "An order comes in",
    text: "Buyers pay through a secure payment page. You get a notice and pack the item.",
    screen: (
      <Screen title="New order">
        <ScreenCard>
          <p className="text-xs text-[#6E6A63]">Order paid</p>
          <p className="mt-1 text-sm font-bold text-[#111111]">Ankara two-piece set × 1</p>
          <p className="text-xs text-[#6E6A63]">Pack and dispatch within 48 hours</p>
        </ScreenCard>
        <div className="mt-3 rounded-xl bg-[#F1F7FE] px-3 py-2 text-xs font-semibold text-[#1F5FA8]">Status: Packing</div>
      </Screen>
    ),
  },
  {
    title: "Get paid",
    text: "Your sales minus 5% commission are sent to your bank account.",
    screen: SELLER_EARNINGS_SCREEN,
  },
];

/** Five steps a seller can tap through. */
export function Walkthrough() {
  return <StepWalkthrough steps={STEPS} />;
}
