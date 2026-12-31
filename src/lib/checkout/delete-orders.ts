import "server-only";
import type { Firestore } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { CheckoutError } from "@/lib/checkout/create-order";
import { readStockChange, shouldReturnStock } from "@/lib/checkout/stock";
import { openWalletForReturn, returnToWallet } from "@/lib/wallet/wallet";
import { walletStillUsedKobo } from "@/lib/wallet/split";
import type { Order } from "@/types/store";

/** Deletes an order. Items that never left the shop go back on sale, and an unpaid order's wallet money goes back to the buyer. */
async function deleteAndReturn(db: Firestore, orderId: string): Promise<boolean> {
  const ref = db.collection("orders").doc(orderId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return false;
    const order = { ...(snap.data() as Omit<Order, "id">), id: snap.id } as Order;
    const wallet = order.paymentStatus === "pending" ? await openWalletForReturn(db, tx, order) : null;
    const { changes } = shouldReturnStock(order) ? await readStockChange(db, tx, order, 1) : { changes: [] };
    const now = new Date().toISOString();
    for (const change of changes) tx.update(change.ref, { variants: change.variants, updatedAt: now });
    if (wallet) returnToWallet(db, tx, wallet, order, walletStillUsedKobo(order), "Returned: order deleted", now);
    tx.delete(ref);
    return true;
  });
}

/** Deletes one order. Only the server deletes orders; the client rules block it. */
export async function deleteOrder(orderId: string): Promise<void> {
  const db = getAdminDb();
  if (!db) throw new CheckoutError("Firebase is not configured.", 503);

  const deleted = await deleteAndReturn(db, orderId);
  if (!deleted) throw new CheckoutError("Order not found.", 404);
}

/** Deletes every order in batches of 400. Returns how many were removed. */
export async function deleteAllOrders(): Promise<number> {
  const db = getAdminDb();
  if (!db) throw new CheckoutError("Firebase is not configured.", 503);

  let removed = 0;
  for (;;) {
    const snap = await db.collection("orders").limit(400).get();
    if (snap.empty) break;
    // Orders holding stock or wallet money are deleted one by one, so both go back first.
    const holding = snap.docs.filter((doc) => {
      const order = { ...(doc.data() as Omit<Order, "id">), id: doc.id } as Order;
      return shouldReturnStock(order) || (order.paymentStatus === "pending" && (order.walletKobo ?? 0) > 0);
    });
    for (const doc of holding) await deleteAndReturn(db, doc.id);
    const batch = db.batch();
    snap.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
    removed += snap.size;
  }
  return removed;
}
