import type { Order } from "@/types/store";

/** "active" is moving, "ready" is paid but not moving yet, "waiting" needs payment, "idle" is complete, "failed" is cancelled. */
export type DotTone = "active" | "ready" | "waiting" | "idle" | "failed";

/** True once the buyer has the order, or it was closed. */
export function isOrderFinished(order: Order): boolean {
  return order.trackingStatus === "delivered" || order.trackingStatus === "picked_up" || !!order.completedAt;
}

/**
 * The list dot for one order: yellow while payment is not confirmed, green while still moving,
 * grey once complete, red if cancelled.
 */
export function orderTone(order: Order): DotTone {
  if (order.trackingStatus === "cancelled") return "failed";
  if (isOrderFinished(order)) return "idle";
  if (order.paymentStatus === "awaiting_transfer" || order.paymentStatus === "pending") return "waiting";
  // Steady green until the parcel is actually moving; only then does the dot pulse.
  if (order.trackingStatus === "in_transit" || order.trackingStatus === "out_for_delivery") return "active";
  return "ready";
}
