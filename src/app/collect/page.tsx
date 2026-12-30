import type { Metadata } from "next";
import { OfficerPortal } from "@/components/collection/OfficerPortal";
import { BusinessLanding } from "@/components/business/BusinessLanding";
import { COLLECT_LANDING } from "@/components/business/landing-content";
import { WorkspaceEntry } from "@/components/partner/WorkspaceEntry";

export const metadata: Metadata = {
  title: "Run a collection centre",
  description: "Apply to run a state's collection centre, or open your centre.",
  openGraph: {
    title: "Run a collection centre",
    description: "Apply to run a state's collection centre, or open your centre.",
    url: "/collect",
    images: [{ url: "/images/collection_landing.png", width: 752, height: 508, alt: "Run a collection centre with 9ja Boutique Stores" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Run a collection centre",
    description: "Apply to run a state's collection centre, or open your centre.",
    images: ["/images/collection_landing.png"],
  },
};

export default function CollectPage() {
  return (
    <WorkspaceEntry landing={<BusinessLanding content={COLLECT_LANDING} />}>
      <OfficerPortal />
    </WorkspaceEntry>
  );
}
