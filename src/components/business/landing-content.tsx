"use client";

import type { ReactNode } from "react";
import { Boxes, CalendarCheck, Clock, MapPin, Smartphone, Truck, Users, Wallet, type LucideIcon } from "lucide-react";
import { CentreAppPreview, CENTRE_STEPS } from "@/components/business/landing/centre-demo";
import { CentrePriorities } from "@/components/business/landing/CentrePriorities";
import { RiderAppPreview, RIDER_STEPS } from "@/components/business/landing/rider-demo";
import { RiderEarningsCalculator } from "@/components/business/landing/RiderEarningsCalculator";
import type { WalkthroughStep } from "@/components/business/landing/StepWalkthrough";

export interface LandingContent {
  eyebrow: string;
  title: string;
  intro: string;
  image: string;
  imageAlt: string;
  /** Keeps the person in frame when the photo is cropped tall on phones (and trims the white edge off the rider photo). */
  imageClass: string;
  businessType: "rider" | "collection officer";
  perks: { icon: LucideIcon; title: string; text: string }[];
  stepsTitle: string;
  steps: WalkthroughStep[];
  /** The tappable sample of this business's app. */
  appTitle: string;
  appPreview: ReactNode;
  /** The panel beside the rules: earnings for riders, daily priorities for officers. */
  extraTitle: string;
  extra: ReactNode;
  prepare: string[];
  rules: string[];
  whatsappMessage: string;
}

export const RIDE_LANDING: LandingContent = {
  eyebrow: "Ride with 9ja Boutique Stores",
  title: "All you need is a bike.",
  intro: "Sign up, get approved, and accept deliveries in your state. We bring the orders to the app; you bring the ride.",
  image: "/images/rider_landing.png",
  imageAlt: "A smiling rider on a motorcycle checking a delivery on his phone",
  imageClass: "object-[43%_50%] max-lg:origin-bottom max-lg:scale-[1.03] lg:object-center",
  businessType: "rider",
  perks: [
    { icon: Clock, title: "Work all day", text: "Accept as many deliveries as are waiting in your state, when you are free to ride." },
    { icon: Wallet, title: "Paid after each delivery", text: "Your share goes to your bank account once the buyer confirms receipt, or 3 days after delivery." },
    { icon: Users, title: "Shared fees", text: "If two riders take the same order, the delivery fee is split between them." },
    { icon: Smartphone, title: "Deliveries in the app", text: "Every delivery waiting in your state shows in the app. You do not have to find customers." },
  ],
  stepsTitle: "From registration to getting paid",
  steps: RIDER_STEPS,
  appTitle: "Your rider app",
  appPreview: <RiderAppPreview />,
  extraTitle: "See what you earn",
  extra: <RiderEarningsCalculator />,
  prepare: [
    "Your bike or vehicle, and its plate number if you have one",
    "A phone with WhatsApp",
    "The state you ride in",
    "A bank account in your name, for payouts",
    "A live selfie for identity checks",
  ],
  rules: [
    "You only see deliveries going to buyers in your own state.",
    "The first rider to accept a delivery takes it. The buyer's details show after you accept.",
    "Payment is made by 9ja Boutique Stores once a delivery is complete.",
    "Payouts to a new or changed bank account wait 24 hours.",
  ],
  whatsappMessage: "Hello, I want to ride with 9ja Boutique Stores.",
};

export const COLLECT_LANDING: LandingContent = {
  eyebrow: "Run your state's collection centre",
  title: "Keep your state's parcels moving.",
  intro: "Apply to run the collection centre for your state. Sellers bring their goods in, you send them on by bus, and every parcel stays on track.",
  image: "/images/collection_landing.png",
  imageAlt: "A collection officer holding a parcel in a neat parcel room",
  imageClass: "object-[57%_50%] lg:object-center",
  businessType: "collection officer",
  perks: [
    { icon: MapPin, title: "One centre for your state", text: "You run the centre for the state you apply for, and you see its own list of goods." },
    { icon: Boxes, title: "Check goods in", text: "Mark seller goods as collected at your centre so they can be handed on." },
    { icon: Truck, title: "Hand over to the bus", text: "Parcels are grouped by destination and travel day, ready for the bus company." },
    { icon: CalendarCheck, title: "See what is waiting", text: "Your centre page lists goods still awaiting collection and orders not yet done." },
  ],
  stepsTitle: "From your application to the bus",
  steps: CENTRE_STEPS,
  appTitle: "Your collection centre app",
  appPreview: <CentreAppPreview />,
  extraTitle: "What comes first each day",
  extra: <CentrePriorities />,
  prepare: [
    "Your full name and phone number",
    "The state you will run the centre for",
    "A phone with WhatsApp",
    "A live selfie for identity checks",
  ],
  rules: [
    "You run one centre, for the state you are approved for.",
    "Check each parcel against its order before you confirm it.",
    "Parcels go to the bus company on the delivery days set for their destination state.",
    "Only orders going to another state pass through your centre. Riders collect same-state orders from the shop.",
    "You do not see buyers' details. Sellers' notes on a parcel show on your page.",
  ],
  whatsappMessage: "Hello, I want to run a collection centre with 9ja Boutique Stores.",
};
