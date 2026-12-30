import { SELLER_DELIVERY_LABELS, SELLER_DELIVERY_STEPS } from "@/lib/sellers/delivery-steps";
import type { SellerOrderView } from "@/lib/sellers/seller-orders";
import type { SellerDeliveryStatus } from "@/types/store";

/** Client-safe. How a seller's orders are grouped and labelled on their pages. */

/** The seller's next step, or undefined when there is nothing left for them to do. Same-state orders stop at "packed". */
export function nextSellerStep(order: SellerOrderView): SellerDeliveryStatus | undefined {
  const index = SELLER_DELIVERY_STEPS.indexOf(order.delivery.status);
  const last = order.sameState ? SELLER_DELIVERY_STEPS.indexOf("packed") : SELLER_DELIVERY_STEPS.length - 1;
  return index === -1 || index >= last ? undefined : SELLER_DELIVERY_STEPS[index + 1];
}

/** True when payment is confirmed and the seller still has to pack or hand over. */
export function needsSeller(order: SellerOrderView): boolean {
  return order.readyToPack && nextSellerStep(order) !== undefined;
}

export type SellerOrderGroup = "todo" | "moving" | "unpaid" | "done";

export function sellerOrderGroup(order: SellerOrderView): SellerOrderGroup {
  const { status } = order.delivery;
  if (status === "delivered" || status === "cancelled" || order.rider?.stage === "delivered") return "done";
  if (!order.readyToPack) return "unpaid";
  return needsSeller(order) ? "todo" : "moving";
}

/** Short status for lists: what the seller has to do, or where the order is. */
export function sellerOrderShortStatus(order: SellerOrderView): { label: string; tone: "todo" | "moving" | "done" | "bad" | "neutral" } {
  const { status } = order.delivery;
  if (status === "cancelled") return { label: "Cancelled", tone: "bad" };
  const group = sellerOrderGroup(order);
  if (group === "done") return { label: "Delivered", tone: "done" };
  if (group === "unpaid") return { label: "Awaiting payment", tone: "neutral" };
  if (group === "todo") return { label: status === "packed" ? "Take to centre" : "Pack now", tone: "todo" };
  if (order.rider?.stage === "out_for_delivery") return { label: "Out for delivery", tone: "moving" };
  if (order.rider?.stage === "collected") return { label: "With rider", tone: "moving" };
  if (status === "packed") return { label: order.rider ? "Rider coming" : "Waiting for rider", tone: "moving" };
  if (status === "at_collection_centre") return { label: "At the centre", tone: "moving" };
  if (status === "collected") return { label: "Collected", tone: "moving" };
  return { label: SELLER_DELIVERY_LABELS[status], tone: "moving" };
}

/** Paid and not cancelled. Cancelled items are refunded, so they are not sales. */
export function countsAsSale(order: SellerOrderView): boolean {
  return order.readyToPack && order.delivery.status !== "cancelled";
}
