import { redirect } from "next/navigation";

/** Seller order pages moved to /sell/orders/[orderId]. */
export default async function LegacySellerOrderPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  redirect(`/sell/orders/${encodeURIComponent(orderId)}`);
}
