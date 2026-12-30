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
    images: [{ url: "/images/share/ride-1200x630.jpg", width: 1200, height: 630, type: "image/jpeg", alt: "Ride with 9ja Boutique Stores" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Ride with 9ja Boutique Stores",
    description: "All you need is a bike. Accept deliveries in your state and get paid after each delivery.",
    images: ["/images/share/ride-1200x630.jpg"],
  },
};

export default function RidePage() {
  return (
    <WorkspaceEntry landing={<BusinessLanding content={RIDE_LANDING} />}>
      <RiderDashboard />
    </WorkspaceEntry>
  );
}
