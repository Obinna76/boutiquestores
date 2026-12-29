import "server-only";
import type { DocumentReference, Firestore, Transaction } from "firebase-admin/firestore";
import type { WalletEntry, WalletEntryType } from "@/lib/referrals/model";
import { walletStillUsedKobo } from "@/lib/wallet/split";
import type { Order } from "@/types/store";

export const WALLETS = "wallets";
export const WALLET_ENTRIES = "walletEntries";

/** `wallets/{uid}`. Only the server reads or writes it; the database rules block everyone else. */
export interface WalletDoc {
  balanceKobo?: number;
  earnedKobo?: number;
  code?: string;
  name?: string;
  createdAt?: string;
}

/** A wallet read inside a transaction. Read it before any write, then post entries to it. */
export interface OpenWallet {
  uid: string;
  ref: DocumentReference;
  data: WalletDoc;
  balanceKobo: number;
}

export async function openWallet(db: Firestore, tx: Transaction, uid: string): Promise<OpenWallet> {
  const ref = db.collection(WALLETS).doc(uid);
  const data = ((await tx.get(ref)).data() ?? {}) as WalletDoc;
  return { uid, ref, data, balanceKobo: data.balanceKobo ?? 0 };
}

/**
 * Changes a balance and records why, in the caller's transaction. The entry ID is fixed by the event,
 * and create() fails if it exists, so the same event can never move money twice.
 */
export function postEntry(
  db: Firestore,
  tx: Transaction,
  wallet: OpenWallet,
  entry: { id: string; type: WalletEntryType; amountKobo: number; note: string; orderCode?: string },
  now: string,
): void {
  wallet.balanceKobo += entry.amountKobo;
  const record: Omit<WalletEntry, "id"> & { uid: string } = {
    uid: wallet.uid,
    type: entry.type,
    amountKobo: entry.amountKobo,
    balanceAfterKobo: wallet.balanceKobo,
    note: entry.note,
    ...(entry.orderCode ? { orderCode: entry.orderCode } : {}),
    createdAt: now,
  };
  tx.create(db.collection(WALLET_ENTRIES).doc(entry.id), record);
  tx.set(wallet.ref, { balanceKobo: wallet.balanceKobo, updatedAt: now }, { merge: true });
}

/** Opens the buyer's wallet when this order still holds wallet money. Null when there is nothing to give back. */
export async function openWalletForReturn(db: Firestore, tx: Transaction, order: Order): Promise<OpenWallet | null> {
  if (!order.userId || walletStillUsedKobo(order) === 0) return null;
  return openWallet(db, tx, order.userId);
}

/** Gives wallet money back for an order. Returns the order's new `walletReturnedKobo`. */
export function returnToWallet(
  db: Firestore,
  tx: Transaction,
  wallet: OpenWallet,
  order: Order,
  amountKobo: number,
  note: string,
  now: string,
): number {
  const returned = (order.walletReturnedKobo ?? 0) + amountKobo;
  postEntry(
    db,
    tx,
    wallet,
    // An order can be returned, paid late, then returned again, so the time is part of the ID.
    { id: `return__${order.id}__${Date.parse(now)}`, type: "return", amountKobo, note, orderCode: order.orderCode },
    now,
  );
  return returned;
}
