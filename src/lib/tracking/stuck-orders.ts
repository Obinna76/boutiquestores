import { receivedAt } from "@/lib/tracking/received-at";
import type { Order } from "@/types/store";

const DAY_MS = 24 * 60 * 60 * 1000;

/** An order is listed once it has gone this many days without moving on. */
export const STUCK_AFTER_DAYS = 5;

const ON_THE_WAY = new Set(["dispatched", "in_transit", "out_for_delivery", "ready_for_pickup"]);

export type StuckReason = "not_marked_delivered" | "on_the_way_too_long";

export interface StuckOrder {
  order: Order;
  reason: StuckReason;
  /** When the order reached the stage it has been stuck at. */
  since: string;
  days: number;
}

/**
 * Paid orders that are not closed and have gone too long without reaching the buyer:
 * - every seller handed over, but nobody marked the order Delivered
 * - still on the way (dispatched, in transit, out for delivery) with no update for too long
 * Read-only: nothing here changes an order.
 */
export function findStuckOrders(orders: Order[], now: number): StuckOrder[] {
  const stuck: StuckOrder[] = [];
  for (const order of orders) {
    if (order.completedAt || order.paymentStatus !== "paid" || order.trackingStatus === "cancelled") continue;
    if (receivedAt(order)) continue;

    let reason: StuckReason;
    let since: string | undefined;
    if (order.deliveredAt) {
      reason = "not_marked_delivered";
      since = order.deliveredAt;
    } else if (ON_THE_WAY.has(order.trackingStatus)) {
      reason = "on_the_way_too_long";
      since = order.trackingHistory[0]?.timestamp ?? order.updatedAt;
    } else {
      continue;
    }

    const days = Math.floor((now - Date.parse(since)) / DAY_MS);
    if (Number.isNaN(days) || days < STUCK_AFTER_DAYS) continue;
    stuck.push({ order, reason, since, days });
  }
  // Longest waiting first.
  return stuck.sort((a, b) => b.days - a.days);
}
