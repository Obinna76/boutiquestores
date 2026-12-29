import "server-only";
import type { Firestore } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { CheckoutError } from "@/lib/checkout/create-order";
import { openWalletForReturn, returnToWallet } from "@/lib/wallet/wallet";
import { walletStillUsedKobo } from "@/lib/wallet/split";
import type { Order } from "@/types/store";

/** Deletes an order. If it was never paid, its wallet money goes back to the buyer in the same step. */
async function deleteWithWalletReturn(db: Firestore, orderId: string): Promise<boolean> {
  const ref = db.collection("orders").doc(orderId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return false;
    const order = { ...(snap.data() as Omit<Order, "id">), id: snap.id } as Order;
    const wallet = order.paymentStatus === "pending" ? await openWalletForReturn(db, tx, order) : null;
    if (wallet) {
      returnToWallet(db, tx, wallet, order, walletStillUsedKobo(order), "Returned: order deleted", new Date().toISOString());
    }
    tx.delete(ref);
    return true;
  });
}

/** Deletes one order. Only the server deletes orders; the client rules block it. */
export async function deleteOrder(orderId: string): Promise<void> {
  const db = getAdminDb();
  if (!db) throw new CheckoutError("Firebase is not configured.", 503);

  const deleted = await deleteWithWalletReturn(db, orderId);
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
    // Unpaid orders holding wallet money are deleted one by one, so the money goes back first.
    const holding = snap.docs.filter((doc) => doc.data().paymentStatus === "pending" && doc.data().walletKobo > 0);
    for (const doc of holding) await deleteWithWalletReturn(db, doc.id);
    const batch = db.batch();
    snap.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
    removed += snap.size;
  }
  return removed;
}
