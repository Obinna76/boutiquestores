import type { Metadata } from "next";
import { SellerDashboard } from "@/components/sellers/SellerDashboard";
import { SellLanding } from "@/components/sellers/landing/SellLanding";
import { WorkspaceEntry } from "@/components/partner/WorkspaceEntry";

export const metadata: Metadata = {
  title: "Seller workspace",
  description: "Manage your products and orders on 9ja Boutique Stores.",
};

export default function SellerDashboardPage() {
  return (
    <WorkspaceEntry landing={<SellLanding />}>
      <SellerDashboard />
    </WorkspaceEntry>
  );
}
