import "server-only";
import { markOrderPaid, releaseUnpaidOrder } from "@/lib/checkout/payments";
import { getAdminDb } from "@/lib/firebase/admin";
import { isStillPaying, PaystackError, verifyTransaction } from "@/lib/paystack/client";
import { StepProblems } from "@/lib/utils/step-problems";
import { amountDueKobo } from "@/lib/wallet/split";
import type { Order } from "@/types/store";

const HOUR_MS = 60 * 60 * 1000;
/** Card orders unpaid for this long are cancelled by the daily job. */
const STALE_AFTER_MS = 2 * HOUR_MS;
/** Bank transfer orders with no confirmed payment for this long are cancelled by the daily job. */
const TRANSFER_STALE_AFTER_MS = 7 * 24 * HOUR_MS;
/** Older orders are left alone: their stock may have been corrected by hand since. */
const IGNORE_AFTER_MS = 7 * 24 * HOUR_MS;

/**
 * Cancels one unpaid card order after asking Paystack about it. An order that turns out to be paid is
 * marked paid instead, and one whose payment is still going through is left alone.
 */
async function releaseIfUnpaid(order: Order, reason: string): Promise<boolean> {
  if (amountDueKobo(order) > 0) {
    try {
      const transaction = await verifyTransaction(order.id);
      if (transaction.status === "success") {
        if (transaction.amount === amountDueKobo(order) && transaction.currency === "NGN") {
          await markOrderPaid(order.id, order.id);
        }
        return false;
      }
      if (isStillPaying(transaction.status)) return false;
    } catch (error) {
      // 400 and 404 mean Paystack has no such payment. Anything else is an outage, so try again later.
      if (!(error instanceof PaystackError) || (error.status !== 400 && error.status !== 404)) return false;
    }
  }
  await releaseUnpaidOrder(order.id, reason);
  return true;
}

/** Daily job: cancels card orders that were never paid. Returns how many. */
export async function releaseStaleOrders(now: number = Date.now()): Promise<number> {
  const db = getAdminDb();
  if (!db) return 0;
  const snap = await db.collection("orders").where("paymentStatus", "==", "pending").get();
  let released = 0;
  const problems = new StepProblems("release-order");
  for (const doc of snap.docs) {
    const order = { ...(doc.data() as Omit<Order, "id">), id: doc.id } as Order;
    const age = now - Date.parse(order.createdAt);
    if (order.paymentMethod !== "paystack" || age < STALE_AFTER_MS || age > IGNORE_AFTER_MS) continue;
    try {
      if (await releaseIfUnpaid(order, "Payment was not completed.")) released += 1;
    } catch (error) {
      problems.add(order.id, error);
    }
  }
  problems.throwIfAny();
  return released;
}

/** Daily job: cancels bank transfer orders nobody paid for or confirmed within 7 days. Returns how many. */
export async function releaseStaleTransfers(now: number = Date.now()): Promise<number> {
  const db = getAdminDb();
  if (!db) return 0;
  // Only the week after the limit is looked at, so stock of much older orders, perhaps corrected by hand, is not touched.
  const snap = await db
    .collection("orders")
    .where("createdAt", ">=", new Date(now - 2 * TRANSFER_STALE_AFTER_MS).toISOString())
    .where("createdAt", "<=", new Date(now - TRANSFER_STALE_AFTER_MS).toISOString())
    .get();
  let released = 0;
  const problems = new StepProblems("release-transfer");
  for (const doc of snap.docs) {
    if (doc.data().paymentStatus !== "awaiting_transfer") continue;
    try {
      await releaseUnpaidOrder(doc.id, "Bank transfer was not received within 7 days.");
      released += 1;
    } catch (error) {
      problems.add(doc.id, error);
    }
  }
  problems.throwIfAny();
  return released;
}

async function pendingWalletOrders(uid: string): Promise<Order[]> {
  const db = getAdminDb();
  if (!db) return [];
  const snap = await db.collection("orders").where("userId", "==", uid).get();
  return snap.docs
    .map((doc) => ({ ...(doc.data() as Omit<Order, "id">), id: doc.id }) as Order)
    .filter((o) => o.paymentStatus === "pending" && o.paymentMethod === "paystack" && (o.walletKobo ?? 0) > 0);
}

/** Wallet money sitting in the user's own unpaid orders. */
export async function heldInUnpaidOrdersKobo(uid: string): Promise<number> {
  return (await pendingWalletOrders(uid)).reduce((sum, o) => sum + (o.walletKobo ?? 0), 0);
}

/** The buyer left Paystack without paying and wants their wallet money back: cancels those orders. */
export async function releaseOwnUnpaidOrders(uid: string): Promise<number> {
  let released = 0;
  for (const order of await pendingWalletOrders(uid)) {
    if (await releaseIfUnpaid(order, "Cancelled by the buyer before payment.")) released += 1;
  }
  return released;
}
