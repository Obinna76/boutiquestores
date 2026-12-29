import type { Order, TrackingStatus } from "@/types/store";

const isReceived = (status: TrackingStatus) => status === "delivered" || status === "picked_up";

/**
 * When the buyer really got the order, or null while it is still on the way. Don't use
 * `order.deliveredAt` for this: it is set once every seller has handed over, days before the buyer
 * has the goods.
 */
export function receivedAt(
  order: Pick<Order, "trackingStatus" | "trackingHistory" | "deliveredAt">,
): string | null {
  if (!isReceived(order.trackingStatus)) return null;
  // History is newest first. The earliest of the latest delivered checkpoints counts, so repeating
  // the checkpoint does not restart the 3 days.
  let at: string | null = null;
  for (const event of order.trackingHistory) {
    if (!isReceived(event.status)) break;
    if (!at || event.timestamp < at) at = event.timestamp;
  }
  return at ?? order.deliveredAt ?? null;
}
