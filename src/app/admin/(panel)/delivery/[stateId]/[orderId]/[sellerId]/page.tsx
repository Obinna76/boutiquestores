import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminDeliveryDetailPage } from "@/components/admin/AdminDeliveryDetailPage";
import { isNigerianStateId } from "@/lib/constants/nigeria-states";

export const metadata: Metadata = {
  title: "Delivery details",
  description: "Seller and buyer details for one package ready for delivery.",
};

export default async function AdminDeliveryDetailRoute({
  params,
}: {
  params: Promise<{ stateId: string; orderId: string; sellerId: string }>;
}) {
  const { stateId, orderId, sellerId } = await params;
  if (!isNigerianStateId(stateId)) notFound();

  return <AdminDeliveryDetailPage stateId={stateId} orderId={orderId} sellerId={sellerId} />;
}
