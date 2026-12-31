import "server-only";
import { StepProblems } from "@/lib/utils/step-problems";
import { createHash, randomInt } from "node:crypto";
import type { Firestore, Transaction } from "firebase-admin/firestore";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { STORE_SETTINGS_COLLECTION } from "@/lib/constants/store-status";
import { notifyReferralReward } from "@/lib/notifications/events";
import {
  DEFAULT_MIN_ORDER_KOBO,
  DEFAULT_REWARD_KOBO,
  REFERRAL_WINDOW_DAYS,
  bestOrder,
  isReferralCode,
  orderProgress,
  shortName,
  type FriendProgress,
  type MyReferrals,
  type Referral,
  type ReferralSettings,
  type WalletEntry,
} from "@/lib/referrals/model";
import { WALLETS, WALLET_ENTRIES, openWallet, postEntry, type OpenWallet, type WalletDoc } from "@/lib/wallet/wallet";
import type { Order } from "@/types/store";

const CODES = "referralCodes";
const REFERRALS = "referrals";
const SETTINGS_DOC = "referrals";
/** Firestore allows 30 values in one `in` query. */
const IN_LIMIT = 30;
const MAX_CODE_ATTEMPTS = 8;
const DAY_MS = 24 * 60 * 60 * 1000;

export class ReferralError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

function requireDb(): Firestore {
  const db = getAdminDb();
  if (!db) throw new ReferralError("The store is not connected to its database yet.", 503);
  return db;
}

// ---------- Settings ----------

export async function getReferralSettings(): Promise<ReferralSettings> {
  const data = (await requireDb().collection(STORE_SETTINGS_COLLECTION).doc(SETTINGS_DOC).get()).data();
  return {
    enabled: data?.enabled !== false,
    rewardKobo: typeof data?.rewardKobo === "number" ? data.rewardKobo : DEFAULT_REWARD_KOBO,
    minOrderKobo: typeof data?.minOrderKobo === "number" ? data.minOrderKobo : DEFAULT_MIN_ORDER_KOBO,
  };
}

export async function saveReferralSettings(settings: ReferralSettings): Promise<void> {
  await requireDb()
    .collection(STORE_SETTINGS_COLLECTION)
    .doc(SETTINGS_DOC)
    .set({ ...settings, updatedAt: new Date().toISOString() });
}

// ---------- Codes ----------

/** No vowels, so no words, and none of 0/O, 1/I/L. */
const SUFFIX_ALPHABET = "23456789BCDFGHJKMNPQRSTVWXYZ";

function makeCode(name: string): string {
  const letters = (name.trim().split(/\s+/)[0] ?? "")
    .normalize("NFKD")
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .slice(0, 4);
  const prefix = letters.length >= 2 ? letters : "BTQ";
  for (;;) {
    const suffix = Array.from({ length: 4 }, () => SUFFIX_ALPHABET[randomInt(SUFFIX_ALPHABET.length)]).join("");
    if (isReferralCode(prefix + suffix)) return prefix + suffix;
  }
}

async function accountName(db: Firestore, uid: string): Promise<string> {
  const saved = (await db.collection("users").doc(uid).get()).data()?.name;
  if (typeof saved === "string" && saved.trim()) return saved.trim().slice(0, 80);
  const user = await getAdminAuth()?.getUser(uid).catch(() => null);
  return (user?.displayName ?? "").trim().slice(0, 80);
}

/** The user's wallet with their code. Creates both the first time, so older customers get one too. */
async function ensureAccount(uid: string): Promise<WalletDoc & { code: string; name: string }> {
  const db = requireDb();
  const ref = db.collection(WALLETS).doc(uid);
  const name = await accountName(db, uid);
  const existing = (await ref.get()).data() as WalletDoc | undefined;
  if (existing?.code) {
    if (name && name !== existing.name) await ref.set({ name }, { merge: true });
    return { ...existing, code: existing.code, name: name || existing.name || "" };
  }

  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
    const code = makeCode(name);
    const created = await db.runTransaction(async (tx) => {
      const codeRef = db.collection(CODES).doc(code);
      const [walletSnap, codeSnap] = await Promise.all([tx.get(ref), tx.get(codeRef)]);
      const wallet = walletSnap.data() as WalletDoc | undefined;
      if (wallet?.code) return { ...wallet, code: wallet.code, name };
      if (codeSnap.exists) return null;
      const now = new Date().toISOString();
      const next = { balanceKobo: 0, earnedKobo: 0, createdAt: now, ...wallet, code, name };
      tx.create(codeRef, { uid, createdAt: now });
      tx.set(ref, next);
      return next;
    });
    if (created) return created;
  }
  throw new ReferralError("Could not create your code. Please try again.", 500);
}

/** The first name of the person who owns a code, or null when the code does not exist. */
export async function findCodeOwner(code: string): Promise<{ firstName: string } | null> {
  if (!isReferralCode(code)) return null;
  const db = getAdminDb();
  if (!db) return null;
  const uid = (await db.collection(CODES).doc(code).get()).data()?.uid as string | undefined;
  if (!uid) return null;
  const name = ((await db.collection(WALLETS).doc(uid).get()).data() as WalletDoc | undefined)?.name ?? "";
  return { firstName: name.split(/\s+/)[0] || "A friend" };
}

// ---------- Joining ----------

function phoneTail(phone: unknown): string {
  const digits = typeof phone === "string" ? phone.replace(/\D/g, "") : "";
  return digits.length >= 10 ? digits.slice(-10) : "";
}

/** Whether the account is new enough to be referred. Uses the sign-up date from Firebase, which users can't edit. */
async function isNewAccount(uid: string): Promise<boolean> {
  const user = await getAdminAuth()?.getUser(uid);
  const created = Date.parse(user?.metadata.creationTime ?? "");
  return !Number.isNaN(created) && Date.now() - created <= REFERRAL_WINDOW_DAYS * DAY_MS;
}

/** Links a new customer to the person whose code they used. Permanent. */
export async function claimReferral(uid: string, code: string): Promise<{ referrerName: string }> {
  const db = requireDb();
  const settings = await getReferralSettings();
  if (!settings.enabled) throw new ReferralError("Referrals are paused right now.", 409);

  const referrerId = (await db.collection(CODES).doc(code).get()).data()?.uid as string | undefined;
  if (!referrerId) throw new ReferralError("We could not find that code. Check it and try again.", 404);
  if (referrerId === uid) throw new ReferralError("You cannot use your own code.", 409);
  if (!(await isNewAccount(uid))) {
    throw new ReferralError("Referral codes are for new customers only.", 409);
  }

  const [me, users] = await Promise.all([
    ensureAccount(uid),
    db.getAll(db.collection("users").doc(uid), db.collection("users").doc(referrerId)),
  ]);
  const myPhone = phoneTail(users[0].data()?.phone);
  if (myPhone && myPhone === phoneTail(users[1].data()?.phone)) {
    throw new ReferralError("This code belongs to an account with your phone number.", 409);
  }

  return db.runTransaction(async (tx) => {
    const ref = db.collection(REFERRALS).doc(uid);
    const [mine, theirs, wallet, orders] = await Promise.all([
      tx.get(ref),
      tx.get(db.collection(REFERRALS).doc(referrerId)),
      tx.get(db.collection(WALLETS).doc(referrerId)),
      tx.get(db.collection("orders").where("userId", "==", uid)),
    ]);
    if (mine.exists) throw new ReferralError("Your account already has a referrer.", 409);
    if (theirs.data()?.referrerId === uid) throw new ReferralError("You referred this person, so they cannot refer you.", 409);
    if (orders.docs.some((doc) => Boolean(doc.data().paidAt))) {
      throw new ReferralError("Referral codes must be added before your first order.", 409);
    }
    const now = new Date().toISOString();
    const referrerName = (wallet.data() as WalletDoc | undefined)?.name ?? "";
    const referral: Omit<Referral, "id"> = {
      referrerId,
      referrerName,
      referredName: me.name,
      code,
      status: "pending",
      rewardKobo: settings.rewardKobo,
      minOrderKobo: settings.minOrderKobo,
      createdAt: now,
      updatedAt: now,
    };
    tx.create(ref, referral);
    return { referrerName: shortName(referrerName) };
  });
}

// ---------- Rewards ----------

function toReferral(id: string, data: FirebaseFirestore.DocumentData): Referral {
  return { ...(data as Omit<Referral, "id">), id };
}

async function ordersByUser(db: Firestore, uids: string[]): Promise<Map<string, Order[]>> {
  const chunks: string[][] = [];
  for (let i = 0; i < uids.length; i += IN_LIMIT) chunks.push(uids.slice(i, i + IN_LIMIT));
  const snaps = await Promise.all(chunks.map((ids) => db.collection("orders").where("userId", "in", ids).get()));
  const byUser = new Map<string, Order[]>();
  for (const doc of snaps.flatMap((snap) => snap.docs)) {
    const order = { ...(doc.data() as Omit<Order, "id">), id: doc.id } as Order;
    byUser.set(order.userId!, [...(byUser.get(order.userId!) ?? []), order]);
  }
  return byUser;
}

function sameText(a: unknown, b: unknown): boolean {
  const clean = (v: unknown) => (typeof v === "string" ? v.toLowerCase().replace(/[^a-z0-9]/g, "") : "");
  return clean(a).length >= 8 && clean(a) === clean(b);
}

/** Signs that the "friend" may be the referrer. Any of these sends the reward to the admin first. */
async function findFlags(db: Firestore, referral: Referral, order: Order): Promise<string[]> {
  const [referrer, siblings] = await Promise.all([
    db.collection("users").doc(referral.referrerId).get(),
    db.collection(REFERRALS).where("referrerId", "==", referral.referrerId).get(),
  ]);
  const phone = phoneTail(order.customer.phone);
  const flags: string[] = [];
  if (phone && phone === phoneTail(referrer.data()?.phone)) flags.push("Order uses the referrer's phone number");
  if (sameText(order.deliveryAddress, referrer.data()?.address)) flags.push("Order goes to the referrer's address");
  if (phone && siblings.docs.some((d) => d.id !== referral.id && d.data().orderPhone === phone)) {
    flags.push("Another friend of this referrer ordered with the same phone number");
  }
  return flags;
}

function payReward(
  db: Firestore,
  tx: Transaction,
  wallet: OpenWallet,
  referral: Referral,
  order: Pick<Order, "id" | "orderCode" | "customer">,
  now: string,
): void {
  postEntry(
    db,
    tx,
    wallet,
    { id: `reward__${referral.id}`, type: "reward", amountKobo: referral.rewardKobo, note: `Referral reward: ${shortName(referral.referredName)}` },
    now,
  );
  tx.set(wallet.ref, { earnedKobo: (wallet.data.earnedKobo ?? 0) + referral.rewardKobo }, { merge: true });
  tx.update(db.collection(REFERRALS).doc(referral.id), {
    status: "rewarded",
    orderId: order.id,
    orderCode: order.orderCode,
    orderPhone: phoneTail(order.customer.phone),
    rewardedAt: now,
    updatedAt: now,
  });
}

/** Pays (or holds for review) one referral when an order has earned it. Everything is checked again in the transaction. */
async function settle(db: Firestore, referral: Referral, order: Order): Promise<Referral> {
  const flags = await findFlags(db, referral, order);
  const settled = await db.runTransaction(async (tx) => {
    const ref = db.collection(REFERRALS).doc(referral.id);
    const [referralSnap, orderSnap, wallet] = await Promise.all([
      tx.get(ref),
      tx.get(db.collection("orders").doc(order.id)),
      openWallet(db, tx, referral.referrerId),
    ]);
    const current = toReferral(referral.id, referralSnap.data() ?? {});
    if (current.status !== "pending" || !orderSnap.exists) return current;
    const fresh = { ...(orderSnap.data() as Omit<Order, "id">), id: order.id } as Order;
    if (!orderProgress(fresh, current.minOrderKobo, Date.now()).ready) return current;

    const now = new Date().toISOString();
    if (flags.length > 0) {
      const held = {
        status: "held" as const,
        flags,
        orderId: fresh.id,
        orderCode: fresh.orderCode,
        orderPhone: phoneTail(fresh.customer.phone),
        updatedAt: now,
      };
      tx.update(ref, held);
      return { ...current, ...held };
    }
    payReward(db, tx, wallet, current, fresh, now);
    return { ...current, status: "rewarded" as const, orderId: fresh.id, orderCode: fresh.orderCode, rewardedAt: now };
  });
  if (settled.status === "rewarded") await notifyReferralReward(settled).catch(() => undefined);
  return settled;
}

/** Settles whichever of these referrals are ready. Returns them all, updated, with the orders used to decide. */
async function settleReady(db: Firestore, referrals: Referral[]) {
  const pending = referrals.filter((r) => r.status === "pending");
  const orders = await ordersByUser(db, pending.map((r) => r.id));
  const updated: Referral[] = [];
  const problems = new StepProblems("referral-settle");
  // One at a time: a referrer's rewards share one wallet, and each check looks at the ones before it.
  for (const referral of referrals) {
    const best = referral.status === "pending" ? bestOrder(orders.get(referral.id) ?? [], referral.minOrderKobo, Date.now()) : null;
    if (!best?.progress.ready) {
      updated.push(referral);
      continue;
    }
    try {
      updated.push(await settle(db, referral, best.order));
    } catch (error) {
      problems.add(referral.id, error);
      updated.push(referral);
    }
  }
  return { referrals: updated, orders, problems };
}

/** Called when a buyer taps Received, so their referrer is rewarded straight away. */
export async function settleReferralForBuyer(uid: string | undefined): Promise<void> {
  if (!uid) return;
  const db = requireDb();
  const snap = await db.collection(REFERRALS).doc(uid).get();
  if (snap.exists) await settleReady(db, [toReferral(snap.id, snap.data()!)]);
}

/** Daily job: pays rewards whose 3-day wait has ended. Returns how many were paid. */
export async function settleDueReferrals(): Promise<number> {
  const db = requireDb();
  const snap = await db.collection(REFERRALS).where("status", "==", "pending").get();
  const { referrals, problems } = await settleReady(db, snap.docs.map((d) => toReferral(d.id, d.data())));
  problems.throwIfAny();
  return referrals.filter((r) => r.status === "rewarded").length;
}

// ---------- Profile ----------

function friendProgress(referral: Referral, orders: Order[]): FriendProgress {
  const base = {
    // The friend's account ID stays on the server.
    key: createHash("sha256").update(referral.id).digest("hex").slice(0, 16),
    name: shortName(referral.referredName),
    joinedAt: referral.createdAt,
    rewardKobo: referral.rewardKobo,
  };
  if (referral.status === "rewarded") return { ...base, step: 4, note: null, rewardedAt: referral.rewardedAt };
  if (referral.status === "held") return { ...base, step: 3, note: "under_review" };
  if (referral.status === "blocked") return { ...base, step: referral.orderId ? 3 : 0, note: "blocked" };
  const best = bestOrder(orders, referral.minOrderKobo, Date.now());
  return { ...base, step: best?.progress.step ?? 0, note: best?.progress.note ?? null };
}

/** Only the customer's own code. Reads far less than getMyReferrals, so it suits a share button. */
export async function getMyReferralCode(uid: string): Promise<string> {
  return (await ensureAccount(uid)).code;
}

export async function getMyReferrals(uid: string): Promise<MyReferrals> {
  const db = requireDb();
  const account = await ensureAccount(uid);
  const [settings, mine, referred, myOrders] = await Promise.all([
    getReferralSettings(),
    db.collection(REFERRALS).doc(uid).get(),
    db.collection(REFERRALS).where("referrerId", "==", uid).get(),
    db.collection("orders").where("userId", "==", uid).get(),
  ]);

  const { referrals, orders } = await settleReady(db, referred.docs.map((d) => toReferral(d.id, d.data())));
  const [walletSnap, entriesSnap] = await Promise.all([
    db.collection(WALLETS).doc(uid).get(),
    db.collection(WALLET_ENTRIES).where("uid", "==", uid).get(),
  ]);
  const wallet = walletSnap.data() as WalletDoc | undefined;
  const mineData = mine.exists ? toReferral(uid, mine.data()!) : null;

  return {
    code: account.code,
    settings,
    balanceKobo: wallet?.balanceKobo ?? 0,
    earnedKobo: wallet?.earnedKobo ?? 0,
    pendingKobo: referrals
      .filter((r) => r.status === "pending" || r.status === "held")
      .reduce((sum, r) => sum + r.rewardKobo, 0),
    referredBy: mineData ? { name: shortName(mineData.referrerName), joinedAt: mineData.createdAt } : null,
    canClaim:
      !mineData && settings.enabled && !myOrders.docs.some((d) => Boolean(d.data().paidAt)) && (await isNewAccount(uid)),
    friends: referrals
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((r) => friendProgress(r, orders.get(r.id) ?? [])),
    entries: entriesSnap.docs
      .map((d): WalletEntry => {
        const e = d.data() as WalletEntry;
        return {
          id: d.id,
          type: e.type,
          amountKobo: e.amountKobo,
          balanceAfterKobo: e.balanceAfterKobo,
          note: e.note,
          ...(e.orderCode ? { orderCode: e.orderCode } : {}),
          createdAt: e.createdAt,
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 100)
      // The reward entry's ID holds the friend's account ID, so it is replaced.
      .map((e, i) => ({ ...e, id: String(i) })),
  };
}

// ---------- Admin ----------

export interface ReferralOverview {
  settings: ReferralSettings;
  referrals: Referral[];
  /** Wallet money customers can still spend. */
  outstandingKobo: number;
}

export async function getReferralOverview(): Promise<ReferralOverview> {
  const db = requireDb();
  const [settings, snap, wallets] = await Promise.all([
    getReferralSettings(),
    db.collection(REFERRALS).orderBy("createdAt", "desc").get(),
    db.collection(WALLETS).where("balanceKobo", ">", 0).get(),
  ]);
  return {
    settings,
    referrals: snap.docs.map((d) => toReferral(d.id, d.data())),
    outstandingKobo: wallets.docs.reduce((sum, d) => sum + ((d.data() as WalletDoc).balanceKobo ?? 0), 0),
  };
}

/**
 * "approve" pays a reward held for review. "block" stops a referral for good, and takes the money
 * back if it was already paid (the balance can go below zero if it has been spent).
 */
export async function decideReferral(id: string, action: "approve" | "block"): Promise<Referral> {
  const db = requireDb();
  const result = await db.runTransaction(async (tx) => {
    const ref = db.collection(REFERRALS).doc(id);
    const snap = await tx.get(ref);
    if (!snap.exists) throw new ReferralError("Referral not found.", 404);
    const referral = toReferral(id, snap.data()!);
    const wallet = await openWallet(db, tx, referral.referrerId);
    const now = new Date().toISOString();

    if (action === "approve") {
      if (referral.status !== "held" || !referral.orderId) throw new ReferralError("Only a reward under review can be approved.", 409);
      const orderSnap = await tx.get(db.collection("orders").doc(referral.orderId));
      if (!orderSnap.exists) throw new ReferralError("The order for this reward was deleted.", 409);
      const order = { ...(orderSnap.data() as Omit<Order, "id">), id: orderSnap.id } as Order;
      if (!orderProgress(order, referral.minOrderKobo, Date.now()).ready) {
        throw new ReferralError("This order no longer qualifies for a reward.", 409);
      }
      payReward(db, tx, wallet, referral, order, now);
      return { ...referral, status: "rewarded" as const, rewardedAt: now };
    }

    if (referral.status === "blocked") throw new ReferralError("This referral is already blocked.", 409);
    const wasPaid = referral.status === "rewarded";
    if (wasPaid) {
      postEntry(db, tx, wallet, { id: `reversal__${id}`, type: "reversal", amountKobo: -referral.rewardKobo, note: "Referral reward cancelled by the store" }, now);
      tx.set(wallet.ref, { earnedKobo: Math.max(0, (wallet.data.earnedKobo ?? 0) - referral.rewardKobo) }, { merge: true });
    }
    tx.update(ref, { status: "blocked", ...(wasPaid ? { reversedAt: now } : {}), updatedAt: now });
    return { ...referral, status: "blocked" as const, ...(wasPaid ? { reversedAt: now } : {}) };
  });
  if (result.status === "rewarded") await notifyReferralReward(result).catch(() => undefined);
  return result;
}
