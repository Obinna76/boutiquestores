import type { Metadata } from "next";
import { AdminAuthGate } from "@/components/admin/AdminAuthGate";
import { StoreShopDashboard } from "@/components/admin/StoreShopDashboard";

export const metadata: Metadata = {
  title: "My shop",
  description: "The store's own shop, managed like a seller's shop.",
};

export default function AdminShopPage() {
  return (
    <AdminAuthGate>
      <StoreShopDashboard />
    </AdminAuthGate>
  );
}
