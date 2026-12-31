import type { Metadata } from "next";
import { AdminRiderDetail } from "@/components/admin/AdminRiderDetail";

export const metadata: Metadata = {
  title: "Rider",
  description: "Rider profile, deliveries and payouts.",
};

export default async function AdminRiderPage({ params }: { params: Promise<{ riderId: string }> }) {
  const { riderId } = await params;
  return <AdminRiderDetail riderId={riderId} />;
}
