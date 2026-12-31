"use client";

import { Boxes, Clock, Home, Truck } from "lucide-react";
import { AppPreview, type PreviewTab } from "@/components/business/landing/AppPreview";
import { ApprovedScreen } from "@/components/business/landing/ApprovedScreen";
import { Field, Row, RowHeading, Screen, ScreenButton, ScreenCard, ScreenStatus, Stat } from "@/components/business/landing/phone";
import type { WalkthroughStep } from "@/components/business/landing/StepWalkthrough";

export const CENTRE_CONFIRM_SCREEN = (
  <Screen title="Confirm goods">
    <ScreenCard>
      <p className="text-xs text-[#6E6A63]">Brought in by</p>
      <p className="mt-1 text-sm font-bold text-[#111111]">Example Boutique</p>
      <p className="mt-2 text-xs text-[#111111]">1 × Ankara two-piece set</p>
    </ScreenCard>
    <div className="rounded-xl bg-[#FFF9EA] px-3 py-2 text-xs text-[#5C3A00]">Seller&apos;s note: size 12, blue</div>
    <ScreenButton>Confirm arrival</ScreenButton>
  </Screen>
);

export const CENTRE_STEPS: WalkthroughStep[] = [
  {
    title: "Apply for your state",
    text: "Give your contact details, the state whose centre you will run and a live selfie.",
    screen: (
      <Screen title="Officer application">
        <Field label="Full name" value="Example Officer" />
        <Field label="State whose centre you run" value="Lagos" />
        <Field label="Live selfie" value="Taken" />
        <ScreenButton tone="green">Submit application</ScreenButton>
      </Screen>
    ),
  },
  {
    title: "Get approved",
    text: "Our team reviews your application and confirms your state. Your centre page then opens.",
    screen: <ApprovedScreen subject="Your application" nextLabel="Your centre" next="Lagos collection centre · Open" />,
  },
  {
    title: "Confirm goods as they arrive",
    text: "Sellers bring in their packed goods. Check each parcel against its order, then confirm it.",
    screen: CENTRE_CONFIRM_SCREEN,
  },
  {
    title: "See which bus they go on",
    text: "Confirmed parcels are grouped for you by destination state and travel day.",
    screen: (
      <Screen title="Next buses">
        <Row title="Rivers" meta="4 parcels · Today" />
        <Row title="Enugu" meta="7 parcels · Friday" />
        <Row title="Kano" meta="2 parcels · Saturday" />
      </Screen>
    ),
  },
  {
    title: "Hand over to the bus company",
    text: "Record the transport company and waybill number. Riders in the destination state take it from there.",
    screen: (
      <Screen title="Bus hand-over">
        <Field label="Going to" value="Rivers · 4 parcels" />
        <Field label="Transport company" value="Example Transport" />
        <Field label="Waybill number (optional)" value="WB-0001" />
        <ScreenStatus>Status: In transit to Rivers</ScreenStatus>
      </Screen>
    ),
  },
];

const CENTRE_TABS: PreviewTab[] = [
  {
    key: "home",
    label: "Home",
    icon: Home,
    screen: (
      <>
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Expected" value="6" />
          <Stat label="To confirm" value="3" tone="alert" />
          <Stat label="For the bus" value="13" />
          <Stat label="Handed over" value="42" />
        </div>
        <RowHeading>Next buses</RowHeading>
        <Row title="Rivers" meta="4 parcels · Today" />
        <Row title="Enugu" meta="7 parcels · Friday" />
      </>
    ),
  },
  {
    key: "confirm",
    label: "Confirm",
    icon: Boxes,
    screen: (
      <>
        <RowHeading>At your counter</RowHeading>
        <Row title="Example Boutique" meta="1 × Ankara two-piece set" />
        <ScreenButton>Confirm arrival</ScreenButton>
        <Row title="Sample Styles" meta="2 × Denim jacket" />
        <ScreenButton>Confirm arrival</ScreenButton>
      </>
    ),
  },
  {
    key: "expected",
    label: "Expected",
    icon: Clock,
    screen: (
      <>
        <RowHeading>Sellers still to bring</RowHeading>
        <Row title="Example Boutique" meta="Leather tote bag × 1 · Packed, coming in" />
        <Row title="Sample Styles" meta="Men's linen shirt × 1 · Not packed yet" />
        <ScreenButton tone="green">Message seller on WhatsApp</ScreenButton>
      </>
    ),
  },
  {
    key: "bus",
    label: "Bus",
    icon: Truck,
    screen: (
      <>
        <RowHeading>Ready to hand over</RowHeading>
        <Row title="To Rivers" meta="4 parcels · travels today" />
        <Field label="Transport company" value="Example Transport" />
        <Field label="Waybill number (optional)" value="WB-0001" />
        <ScreenButton>Hand over</ScreenButton>
      </>
    ),
  },
];

export function CentreAppPreview() {
  return <AppPreview title="Collection centre" label="Example of the collection centre app" tabs={CENTRE_TABS} />;
}
