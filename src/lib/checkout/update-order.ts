import "server-only";
import { TRACKING_STAGE_LABELS } from "@/lib/constants/store";
import { getAdminDb } from "@/lib/firebase/admin";
import { CheckoutError } from "@/lib/checkout/create-order";
import { isStockReturned, readStockChange, shouldReturnStock } from "@/lib/checkout/stock";
import { applyStage } from "@/lib/tracking/apply-stage";
import { STAGE_RANK, isSameStateOrder } from "@/lib/tracking/stage-path";
import { openWalletForReturn, returnToWallet } from "@/lib/wallet/wallet";
import { walletStillUsedKobo } from "@/lib/wallet/split";
import type {
  CarrierInfo,
  Order,
  PaymentStatus,
  TrackingEvent,
  TrackingStatus,
} from "@/types/store";

export type OrderUpdate =
  | { type: "payment"; paymentStatus: PaymentStatus }
  | {
      type: "checkpoint";
      status: TrackingStatus;
      location: string;
      note?: string;
      estimatedDelivery?: string;
      carrierInfo?: CarrierInfo;
    }
  | {
      type: "handed_to_transport";
      carrierInfo: CarrierInfo;
      inTransitLocation: string;
    };

/**
 * Applies an admin update (payment, tracking checkpoint, or hand-over to transport) to an order
 * inside a transaction. Only the server writes to `orders`.
 */
export async function updateOrder(orderId: string, update: OrderUpdate): Promise<Order> {
  const db = getAdminDb();
  if (!db) throw new CheckoutError("Firebase is not configured.", 503);

  const ref = db.collection("orders").doc(orderId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new CheckoutError("Order not found.", 404);

    const order = { ...(snap.data() as Omit<Order, "id">), id: snap.id } as Order;
    const wallet = await openWalletForReturn(db, tx, order);
    const now = new Date().toISOString();
    let next: Order;

    if (update.type === "payment") {
      if (update.paymentStatus === "paid" && order.paymentStatus !== "paid" && (order.walletReturnedKobo ?? 0) > 0) {
        throw new CheckoutError("This order's wallet money was already given back, so the buyer must order again.", 409);
      }
      next = {
        ...order,
        paymentStatus: update.paymentStatus,
        paidAt: update.paymentStatus === "paid" && !order.paidAt ? now : order.paidAt,
        updatedAt: now,
      };
      if (update.paymentStatus === "paid") {
        if (order.paymentStatus !== "paid" && order.trackingStatus === "cancelled") {
          // The money came after the order was cancelled for not paying, so the order opens again.
          next = { ...next, trackingStatus: "order_placed" };
        }
        next = applyStage(next, "payment_confirmed", "Payment confirmed at 9ja Boutique Stores", now);
      }
    } else if (update.type === "handed_to_transport") {
      if (isSameStateOrder(order)) {
        throw new CheckoutError("Same-state orders go out for delivery from the boutique, not by transport.", 409);
      }
      if (STAGE_RANK[order.trackingStatus] !== STAGE_RANK.packed) {
        throw new CheckoutError("The goods must be packed at 9ja Boutique Stores before they go to transport.", 409);
      }
      next = { ...order, carrierInfo: { ...order.carrierInfo, ...update.carrierInfo } };
      next = applyStage(next, "dispatched", "Dispatched from the boutique", now);
      next = applyStage(next, "in_transit", update.inTransitLocation.trim(), now);
    } else {
      // Typed checkpoints can't move the order back to a stage it has already passed.
      const current = STAGE_RANK[order.trackingStatus];
      const requested = STAGE_RANK[update.status];
      if (current !== undefined && requested !== undefined && requested < current) {
        throw new CheckoutError("That stage has already been passed.", 409);
      }

      const event: TrackingEvent = {
        status: update.status,
        title: TRACKING_STAGE_LABELS[update.status],
        location: update.location,
        // Left out when empty: Firestore rejects undefined inside a list.
        ...(update.note?.trim() ? { note: update.note.trim() } : {}),
        timestamp: now,
      };
      next = {
        ...order,
        trackingStatus: update.status,
        currentLocation: update.location,
        estimatedDelivery:
          update.estimatedDelivery !== undefined ? update.estimatedDelivery : order.estimatedDelivery,
        carrierInfo: update.carrierInfo
          ? { ...order.carrierInfo, ...update.carrierInfo }
          : order.carrierInfo,
        trackingHistory: [event, ...order.trackingHistory],
        updatedAt: now,
      };
    }

    // A cancelled bank transfer order is no longer waiting for money.
    if (next.trackingStatus === "cancelled" && next.paymentStatus === "awaiting_transfer") next.paymentStatus = "failed";

    // An order that failed, was refunded or was cancelled gives its wallet money and its stock back.
    const ended =
      next.trackingStatus === "cancelled" || next.paymentStatus === "failed" || next.paymentStatus === "refunded";
    if (ended && shouldReturnStock(order)) {
      const { changes } = await readStockChange(db, tx, order, 1);
      for (const change of changes) tx.update(change.ref, { variants: change.variants, updatedAt: now });
      next.stockReturnedAt = now;
    } else if (!ended && isStockReturned(order)) {
      const { enough, changes } = await readStockChange(db, tx, order, -1);
      if (!enough) throw new CheckoutError("These items have been sold since the order was cancelled, so it cannot be opened again.", 409);
      for (const change of changes) tx.update(change.ref, { variants: change.variants, updatedAt: now });
      next.stockReturnedAt = undefined;
    }
    if (ended && wallet) {
      next.walletReturnedKobo = returnToWallet(db, tx, wallet, order, walletStillUsedKobo(order), "Returned: order cancelled", now);
    }

    // Firestore rejects undefined values, so drop them before writing.
    const cleaned = Object.fromEntries(
      Object.entries(next).filter(([key, v]) => key !== "id" && v !== undefined),
    );
    tx.set(ref, cleaned);
    return next;
  });
}

