import type { Metadata } from "next";
import { SellerDashboard } from "@/components/sellers/SellerDashboard";

export const metadata: Metadata = {
  title: "Seller workspace",
  description: "Manage your products and orders on 9ja Boutique Stores.",
};

export default function SellerPage() {
  return <SellerDashboard />;
}
