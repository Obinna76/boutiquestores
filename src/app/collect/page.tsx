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
    images: [{ url: "/images/share/collect-1200x630.jpg", width: 1200, height: 630, type: "image/jpeg", alt: "Run a collection centre with 9ja Boutique Stores" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Run a collection centre",
    description: "Apply to run a state's collection centre, or open your centre.",
    images: ["/images/share/collect-1200x630.jpg"],
  },
};

export default function CollectPage() {
  return (
    <WorkspaceEntry landing={<BusinessLanding content={COLLECT_LANDING} />}>
      <OfficerPortal />
    </WorkspaceEntry>
  );
}
