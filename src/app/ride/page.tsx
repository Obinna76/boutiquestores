import type { Metadata } from "next";
import { RiderDashboard } from "@/components/rider/RiderDashboard";
import { BusinessLanding } from "@/components/business/BusinessLanding";
import { RIDE_LANDING } from "@/components/business/landing-content";
import { WorkspaceEntry } from "@/components/partner/WorkspaceEntry";

export const metadata: Metadata = {
  title: "Ride with 9ja Boutique Stores",
  description: "All you need is a bike. Accept deliveries in your state and get paid after each delivery.",
  openGraph: {
    title: "Ride with 9ja Boutique Stores",
    description: "All you need is a bike. Accept deliveries in your state and get paid after each delivery.",
    url: "/ride",
    images: [{ url: "/images/rider_landing.png", width: 764, height: 515, alt: "Ride with 9ja Boutique Stores" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Ride with 9ja Boutique Stores",
    description: "All you need is a bike. Accept deliveries in your state and get paid after each delivery.",
    images: ["/images/rider_landing.png"],
  },
};

export default function RidePage() {
  return (
    <WorkspaceEntry landing={<BusinessLanding content={RIDE_LANDING} />}>
      <RiderDashboard />
    </WorkspaceEntry>
  );
}
