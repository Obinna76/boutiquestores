import "server-only";
import { isStoreSeller } from "@/lib/sellers/store-seller";
import { checkBuyer, type BuyerProof } from "@/lib/checkout/buyer-proof";
import { findOrderByCodeAndPhone } from "@/lib/checkout/lookup-order";
import { getAdminDb } from "@/lib/firebase/admin";
import { payOutOrder } from "@/lib/payouts/payouts";
import { settleReferralForBuyer } from "@/lib/referrals/referrals";
import { markOrderDelivered } from "@/lib/tracking/mark-delivered";
import { receivedAt } from "@/lib/tracking/received-at";
import { lookBackFrom } from "@/lib/utils/daily-window";
import { StepProblems } from "@/lib/utils/step-problems";
import type { Order, SellerDeliveryStatus, SellerSettlement } from "@/types/store";

/**
 * A seller's part is finished once 9ja Boutique Stores has collected the goods (or it was delivered
 * under the old flow), or the items were cancelled for missing the deadline.
 */
export function isResolved(status: SellerDeliveryStatus | undefined): boolean {
  return status === "collected" || status === "delivered" || status === "cancelled";
}

/**
 * Handed over for the delivery deadline: the goods reached the centre. Any step after
 * "packed" counts, including the older statuses kept on past orders.
 */
export function isHandedOver(status: SellerDeliveryStatus | undefined): boolean {
  return status !== undefined && status !== "awaiting_packing" && status !== "packed";
}

/** Days after the buyer gets the order before it closes, and sellers are paid, without their confirmation. */
export const AUTO_COMPLETE_DAYS = 3;

/**
 * When the 3 days start: when the buyer got the order. An order whose sellers were all cancelled is
 * never delivered and pays nobody, so it counts from when the last one was cancelled.
 */
function windowStart(order: Order): string | null {
  const nothingToDeliver = order.sellerIds?.every((id) => order.sellerDeliveries?.[id]?.status === "cancelled");
  return receivedAt(order) ?? (nothingToDeliver ? (order.deliveredAt ?? null) : null);
}

export class OrderCompletionError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

function requireDb() {
  const db = getAdminDb();
  if (!db) throw new OrderCompletionError("Firebase is not configured.", 503);
  return db;
}

/**
 * Closes an order for payouts in one transaction. Safe to run twice: an order
 * that is already completed is returned unchanged.
 */
async function completeOrder(orderId: string, by: "customer" | "auto", dueBefore?: string): Promise<Order> {
  const db = requireDb();
  const ref = db.collection("orders").doc(orderId);

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new OrderCompletionError("Order not found.", 404);
    const order = { ...(snap.data() as Omit<Order, "id">), id: snap.id } as Order;

    if (order.completedAt) return order;
    if (!order.sellerIds?.length) {
      throw new OrderCompletionError("This order has no seller items to pay out.", 409);
    }
    if (order.paymentStatus !== "paid") {
      throw new OrderCompletionError("Payment must be confirmed before the order can be completed.", 409);
    }
    const allHandedOver = order.sellerIds.every((id) => isResolved(order.sellerDeliveries?.[id]?.status));
    if (!allHandedOver || !order.deliveredAt) {
      throw new OrderCompletionError("Every seller must mark their part delivered first.", 409);
    }
    const startedAt = windowStart(order);
    if (!startedAt) {
      throw new OrderCompletionError("This order has not been delivered yet.", 409);
    }
    if (dueBefore && startedAt > dueBefore) {
      throw new OrderCompletionError("The confirmation window has not ended yet.", 409);
    }

    // Read every seller's commission rate before writing anything.
    const sellerSnaps = await Promise.all(order.sellerIds.map((id) => tx.get(db.collection("sellers").doc(id))));
    const commissionBySeller = new Map<string, number>(
      sellerSnaps.map((s) => [s.id, (s.data()?.commissionPercent as number | undefined) ?? 0]),
    );

    const now = new Date().toISOString();
    const grossBySeller = new Map<string, number>();
    for (const item of order.items) {
      if (!item.sellerId) continue;
      grossBySeller.set(item.sellerId, (grossBySeller.get(item.sellerId) ?? 0) + item.unitPriceKobo * item.quantity);
    }

    const settlements: Record<string, SellerSettlement> = {};
    for (const sellerId of order.sellerIds) {
      // Buyers already paid the store, so its own shop is owed nothing.
      if (isStoreSeller(sellerId)) continue;
      // Cancelled sellers are not paid, even though their items were in the order.
      const cancelled = order.sellerDeliveries?.[sellerId]?.status === "cancelled";
      const grossKobo = cancelled ? 0 : (grossBySeller.get(sellerId) ?? 0);
      const commissionPercent = commissionBySeller.get(sellerId) ?? 0;
      const commissionKobo = Math.round((grossKobo * commissionPercent) / 100);
      settlements[sellerId] = {
        grossKobo,
        commissionPercent,
        commissionKobo,
        netKobo: grossKobo - commissionKobo,
        status: "ready_for_payout",
        readyAt: now,
      };
    }

    tx.update(ref, {
      completedAt: now,
      completedBy: by,
      sellerSettlements: settlements,
      payoutsDue: true,
      updatedAt: now,
    });
    return { ...order, completedAt: now, completedBy: by, sellerSettlements: settlements, updatedAt: now };
  });
}

/**
 * Starts the automatic payouts for a closed order. A payout problem is logged and never undoes the
 * completed order. The order keeps `payoutsDue` until its payout records exist, so the daily job can finish it.
 */
async function startPayouts(orderId: string): Promise<void> {
  try {
    await payOutOrder(orderId);
  } catch (error) {
    console.error("[payouts]", orderId, error);
  }
}

/** The customer taps Received. Needs the order code, checkout phone number, and proof that it is the buyer. */
export async function confirmReceivedByCustomer(orderCode: string, phone: string, proof: BuyerProof): Promise<Order> {
  const order = await findOrderByCodeAndPhone(orderCode, phone);
  if (!order) throw new OrderCompletionError("Order not found.", 404);
  const buyer = checkBuyer(order, proof);
  if (!buyer.ok) throw new OrderCompletionError(buyer.error, 403);
  // Receiving the goods is the delivery: a package still out for delivery is marked delivered first.
  if (order.trackingStatus === "out_for_delivery") {
    await markOrderDelivered(order.id, "Received by customer");
  }
  const completed = await completeOrder(order.id, "customer");
  await startPayouts(order.id);
  // Pays the person who referred this buyer. A problem here is retried by the daily job.
  await settleReferralForBuyer(completed.userId).catch((error) => console.error("[referral-reward]", order.id, error));
  return completed;
}

/** Daily job: closes orders that have waited the full window with no confirmation. Returns how many closed. */
export async function completeDueOrders(now: Date = new Date()): Promise<number> {
  const cutoffMs = now.getTime() - AUTO_COMPLETE_DAYS * 24 * 60 * 60 * 1000;
  const dueBefore = new Date(cutoffMs).toISOString();
  // Finds orders the sellers handed over long enough ago. completeOrder then checks the real delivery date.
  const snapshot = await requireDb()
    .collection("orders")
    .where("deliveredAt", ">=", lookBackFrom(now, 60))
    .where("deliveredAt", "<=", dueBefore)
    .get();

  let completed = 0;
  const problems = new StepProblems("complete-order");
  for (const doc of snapshot.docs) {
    const data = { ...(doc.data() as Omit<Order, "id">), id: doc.id } as Order;
    if (data.completedAt || !data.sellerIds?.length) continue;
    const startedAt = windowStart(data);
    if (!startedAt || startedAt > dueBefore) continue;
    try {
      await completeOrder(doc.id, "auto", dueBefore);
      completed += 1;
      await startPayouts(doc.id);
    } catch (error) {
      // An OrderCompletionError only means the order is not ready to close yet.
      if (!(error instanceof OrderCompletionError)) problems.add(doc.id, error);
    }
  }
  problems.throwIfAny();
  return completed;
}
