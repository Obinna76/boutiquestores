"use client";

import { CheckCircle2, Home, Inbox, Truck } from "lucide-react";
import { AppPreview, type PreviewTab } from "@/components/business/landing/AppPreview";
import { ApprovedScreen } from "@/components/business/landing/ApprovedScreen";
import { Field, Row, RowHeading, Screen, ScreenButton, ScreenCard, ScreenStatus, Stat } from "@/components/business/landing/phone";
import type { WalkthroughStep } from "@/components/business/landing/StepWalkthrough";

export const RIDER_DELIVERY_SCREEN = (
  <Screen title="Your delivery">
    <ScreenCard>
      <p className="text-xs text-[#6E6A63]">Deliver to</p>
      <p className="mt-1 text-sm font-bold text-[#111111]">Example buyer</p>
      <p className="text-xs text-[#6E6A63]">Allen Avenue, Ikeja, Lagos</p>
    </ScreenCard>
    <Field label="In the parcel" value="1 × Ankara two-piece set" />
    <ScreenStatus>Status: Out for delivery</ScreenStatus>
    <ScreenButton tone="green">Mark as delivered</ScreenButton>
  </Screen>
);

export const RIDER_STEPS: WalkthroughStep[] = [
  {
    title: "Register with your bike",
    text: "Add your contact details, the state you ride in, your vehicle and a live selfie.",
    screen: (
      <Screen title="Rider application">
        <Field label="State you ride in" value="Lagos" />
        <Field label="Vehicle type" value="Bike" />
        <Field label="Plate number (optional)" value="ABC 123 XY" />
        <Field label="Live selfie" value="Taken" />
        <ScreenButton tone="green">Submit application</ScreenButton>
      </Screen>
    ),
  },
  {
    title: "Get approved",
    text: "Our team reviews your application before you take any delivery. Then add the bank account for your payouts.",
    screen: <ApprovedScreen subject="Your application" nextLabel="Next" next="Add your payout account" />,
  },
  {
    title: "Accept a delivery",
    text: "Pick an offer in your state. The first rider to accept takes it, then sees the buyer's details.",
    screen: (
      <Screen title="Offers">
        <ScreenCard>
          <p className="text-xs text-[#6E6A63]">Collect from</p>
          <p className="mt-1 text-sm font-bold text-[#111111]">Example Boutique</p>
          <p className="text-xs text-[#6E6A63]">Yaba, Lagos</p>
        </ScreenCard>
        <Field label="In the parcel" value="1 × Ankara two-piece set" />
        <ScreenButton>Accept delivery</ScreenButton>
      </Screen>
    ),
  },
  {
    title: "Deliver and mark it done",
    text: "Collect the parcel, hand it to the buyer and mark it as delivered in the app.",
    screen: RIDER_DELIVERY_SCREEN,
  },
  {
    title: "Get paid",
    text: "Your share goes to your bank account once the buyer confirms receipt, or 3 days after delivery.",
    screen: (
      <Screen title="Your payout">
        <ScreenCard>
          <p className="text-xs text-[#6E6A63]">Delivery fee ₦2,500 · one rider</p>
          <p className="mt-1 text-2xl font-extrabold text-[#0B3D2E]">₦2,500</p>
          <p className="text-xs text-[#6E6A63]">Paid to your bank account</p>
        </ScreenCard>
      </Screen>
    ),
  },
];

const RIDER_TABS: PreviewTab[] = [
  {
    key: "home",
    label: "Home",
    icon: Home,
    screen: (
      <>
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Offers" value="5" />
          <Stat label="To collect" value="1" tone="alert" />
          <Stat label="With you" value="2" />
          <Stat label="Delivered" value="18" />
        </div>
        <RowHeading>Do this now</RowHeading>
        <Row title="Example Boutique, Yaba" meta="Collect from the shop" />
        <RowHeading>Up next</RowHeading>
        <Row title="Allen Avenue, Ikeja" meta="With you · start the delivery" />
      </>
    ),
  },
  {
    key: "offers",
    label: "Offers",
    icon: Inbox,
    screen: (
      <>
        <RowHeading>Single deliveries</RowHeading>
        <Row title="Example Boutique" meta="Yaba, Lagos · 1 delivery" />
        <RowHeading>Bus buckets</RowHeading>
        <Row title="Example Transport" meta="Bus of Friday · to Lagos · 4 deliveries" />
        <ScreenButton>Accept delivery</ScreenButton>
        <p className="text-center text-[10px] text-[#6E6A63]">The first rider to accept takes it.</p>
      </>
    ),
  },
  {
    key: "deliveries",
    label: "Deliveries",
    icon: Truck,
    screen: (
      <>
        <RowHeading>3 in progress</RowHeading>
        <Row title="Allen Avenue, Ikeja" meta="Out for delivery" />
        <Row title="Bode Thomas, Surulere" meta="With you" />
        <Row title="Example Boutique, Yaba" meta="To collect" />
        <ScreenButton tone="green">Mark as delivered</ScreenButton>
      </>
    ),
  },
  {
    key: "delivered",
    label: "Delivered",
    icon: CheckCircle2,
    screen: (
      <>
        <RowHeading>18 completed</RowHeading>
        <Row title="Denim jacket × 2" meta="Lekki, Lagos · Delivered" />
        <Row title="Leather tote bag × 1" meta="Gbagada, Lagos · Delivered" />
        <Row title="Men's linen shirt × 1" meta="Maryland, Lagos · Delivered" />
      </>
    ),
  },
];

export function RiderAppPreview() {
  return <AppPreview title="Rider workspace" label="Example of the rider app" tabs={RIDER_TABS} />;
}
