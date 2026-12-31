import type { Metadata } from "next";
import { AdminSellerDetail } from "@/components/admin/AdminSellerDetail";

export const metadata: Metadata = {
  title: "Seller",
  description: "Seller details and products.",
};

export default async function AdminSellerPage({ params }: { params: Promise<{ sellerId: string }> }) {
  const { sellerId } = await params;
  return <AdminSellerDetail sellerId={sellerId} />;
}
