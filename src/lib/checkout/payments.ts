import "server-only";
import { randomUUID } from "node:crypto";
import { TRACKING_STAGE_LABELS } from "@/lib/constants/store";
import { isStockReturned, readStockChange, shouldReturnStock } from "@/lib/checkout/stock";
import { getAdminDb } from "@/lib/firebase/admin";
import { notifyOrderPaid, notifyRefundsOwed } from "@/lib/notifications/events";
import { amountDueKobo, walletStillUsedKobo } from "@/lib/wallet/split";
import { openWallet, openWalletForReturn, postEntry, returnToWallet } from "@/lib/wallet/wallet";
import type { Order, OrderRefund, TrackingEvent } from "@/types/store";

function requireDb() {
  const db = getAdminDb();
  if (!db) throw new Error("Firebase is not configured.");
  return db;
}

export async function getOrder(orderId: string): Promise<Order | null> {
  const snap = await requireDb().collection("orders").doc(orderId).get();
  if (!snap.exists) return null;
  return { ...(snap.data() as Omit<Order, "id">), id: snap.id } as Order;
}

/**
 * Marks a verified order as paid and moves it to "payment confirmed".
 * Idempotent: an already-paid order is returned unchanged.
 *
 * A payment can arrive after the order was cancelled for non-payment. The order is brought back if its
 * items and wallet money are still there; otherwise it stays cancelled and a refund is opened, so check
 * `paymentStatus` on the result.
 */
export async function markOrderPaid(orderId: string, reference: string): Promise<Order> {
  const db = requireDb();
  const ref = db.collection("orders").doc(orderId);
  const paid = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new Error("Order not found.");
    const order = { ...(snap.data() as Omit<Order, "id">), id: snap.id } as Order;
    if (order.paymentStatus === "paid" || order.paymentStatus === "refunded" || order.latePaymentAt) return order;

    const now = new Date().toISOString();
    let restored: Partial<Order> = {};
    if (order.paymentStatus === "failed" || order.trackingStatus === "cancelled") {
      const stock = isStockReturned(order) ? await readStockChange(db, tx, order, -1) : { enough: true, changes: [] };
      const owedKobo = order.walletReturnedKobo ?? 0;
      const wallet = owedKobo > 0 && order.userId ? await openWallet(db, tx, order.userId) : null;
      const canRestore = order.paymentStatus === "failed" && stock.enough && (!wallet || wallet.balanceKobo >= owedKobo);

      if (!canRestore) {
        const refund: OrderRefund = {
          id: randomUUID(),
          sellerId: "",
          amountKobo: amountDueKobo(order),
          status: "awaiting_bank_details",
          reason: "Payment arrived after the order was cancelled.",
          createdAt: now,
          updatedAt: now,
        };
        const late = {
          latePaymentAt: now,
          paystackReference: reference,
          refunds: [...(order.refunds ?? []), refund],
          updatedAt: now,
        };
        tx.update(ref, late);
        return { ...order, ...late };
      }

      for (const change of stock.changes) tx.update(change.ref, { variants: change.variants, updatedAt: now });
      if (wallet) {
        postEntry(
          db,
          tx,
          wallet,
          { id: `spend__${orderId}__${Date.parse(now)}`, type: "spend", amountKobo: -owedKobo, note: "Used on an order", orderCode: order.orderCode },
          now,
        );
        restored = { walletReturnedKobo: 0 };
      }
    }

    const event: TrackingEvent = {
      status: "payment_confirmed",
      title: TRACKING_STAGE_LABELS.payment_confirmed,
      location: order.currentLocation,
      note: amountDueKobo(order) === 0 ? "Paid with wallet." : "Payment confirmed via Paystack.",
      timestamp: now,
    };
    const next: Order = {
      ...order,
      ...restored,
      paymentStatus: "paid",
      paidAt: now,
      paystackReference: reference,
      trackingStatus: "payment_confirmed",
      trackingHistory: [event, ...order.trackingHistory],
      updatedAt: now,
    };
    // The items were taken from stock again above.
    delete next.stockReturnedAt;
    const data = Object.fromEntries(Object.entries(next).filter(([key]) => key !== "id"));
    tx.set(ref, data);
    return next;
  });
  // Emails are sent once per order (deduplicated), and never block or fail the payment.
  if (paid.paymentStatus === "paid") await notifyOrderPaid(paid).catch(() => undefined);
  else await notifyRefundsOwed(orderId).catch(() => undefined);
  return paid;
}

/**
 * Cancels an unpaid card or bank transfer order and returns its reserved stock and wallet money. Only acts
 * while the order is still waiting for money, so repeated calls are harmless.
 */
export async function releaseUnpaidOrder(orderId: string, reason: string): Promise<void> {
  const db = requireDb();
  const ref = db.collection("orders").doc(orderId);

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return;
    const order = { ...(snap.data() as Omit<Order, "id">), id: snap.id } as Order;
    if (order.paymentStatus !== "pending" && order.paymentStatus !== "awaiting_transfer") return;

    const returnStock = shouldReturnStock(order);
    const { changes } = returnStock ? await readStockChange(db, tx, order, 1) : { changes: [] };
    const wallet = await openWalletForReturn(db, tx, order);

    const now = new Date().toISOString();
    for (const change of changes) tx.update(change.ref, { variants: change.variants, updatedAt: now });

    const event: TrackingEvent = {
      status: "cancelled",
      title: TRACKING_STAGE_LABELS.cancelled,
      location: order.currentLocation,
      note: reason,
      timestamp: now,
    };
    tx.update(ref, {
      paymentStatus: "failed",
      ...(returnStock ? { stockReturnedAt: now } : {}),
      ...(wallet
        ? { walletReturnedKobo: returnToWallet(db, tx, wallet, order, walletStillUsedKobo(order), "Returned: payment not completed", now) }
        : {}),
      trackingStatus: "cancelled",
      trackingHistory: [event, ...order.trackingHistory],
      updatedAt: now,
    });
  });
}
