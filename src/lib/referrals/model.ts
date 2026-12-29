/** Client-safe referral types and rules. All money is in kobo. */
import type { Order } from "@/types/store";

export const DEFAULT_REWARD_KOBO = 120_000;
/** The store earns 5% of a seller's item, so ₦24,000 is where a ₦1,200 reward pays for itself. */
export const DEFAULT_MIN_ORDER_KOBO = 2_400_000;
/** Days a shared link is remembered, and how new an account must be to be referred. */
export const REFERRAL_WINDOW_DAYS = 30;
/** Days after delivery before the reward is paid when the buyer does not tap Received. */
export const REWARD_WAIT_DAYS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface ReferralSettings {
  /** Off: no new referrals. Friends who already joined still count. */
  enabled: boolean;
  rewardKobo: number;
  minOrderKobo: number;
}

export type ReferralStatus = "pending" | "held" | "rewarded" | "blocked";

/** `referrals/{referred user's uid}`: one per referred person, so a friend can only ever count once. */
export interface Referral {
  id: string;
  referrerId: string;
  referrerName: string;
  referredName: string;
  code: string;
  status: ReferralStatus;
  /** The terms when the friend joined. Later changes in Settings do not affect them. */
  rewardKobo: number;
  minOrderKobo: number;
  /** Why the reward is waiting for the admin. */
  flags?: string[];
  orderId?: string;
  orderCode?: string;
  /** Last 10 digits of the phone on the qualifying order. */
  orderPhone?: string;
  rewardedAt?: string;
  reversedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type WalletEntryType = "reward" | "spend" | "return" | "reversal";

export interface WalletEntry {
  id: string;
  type: WalletEntryType;
  amountKobo: number;
  balanceAfterKobo: number;
  note: string;
  orderCode?: string;
  createdAt: string;
}

export const REFERRAL_STEPS = ["Joined", "Ordered & paid", "On the way", "Delivered", "Reward earned"] as const;

export type FriendNote = "below_minimum" | "cancelled" | "waiting_confirmation" | "under_review" | "blocked" | null;

export interface FriendProgress {
  key: string;
  name: string;
  joinedAt: string;
  /** Index into REFERRAL_STEPS of the last step reached. */
  step: number;
  note: FriendNote;
  rewardKobo: number;
  rewardedAt?: string;
}

export interface MyReferrals {
  code: string;
  settings: ReferralSettings;
  balanceKobo: number;
  earnedKobo: number;
  pendingKobo: number;
  referredBy: { name: string; joinedAt: string } | null;
  canClaim: boolean;
  friends: FriendProgress[];
  entries: WalletEntry[];
}

const CODE_PATTERN = /^[A-Z]{2,4}[2-9BCDFGHJKMNPQRSTVWXYZ]{4}$/;

/** Every code ends in 4 characters with at least one digit, so it can never be the name of a page such as /account. */
export function isReferralCode(value: string): boolean {
  return CODE_PATTERN.test(value) && /\d/.test(value.slice(-4));
}

/** Accepts a code in any case, or a whole pasted link. Returns the code, or null if it isn't one. */
export function parseReferralCode(input: string): string | null {
  const last = input.trim().split(/[?#]/)[0].replace(/\/+$/, "").split("/").pop() ?? "";
  const code = last.toUpperCase();
  return isReferralCode(code) ? code : null;
}

/** "Ada Obi" -> "Ada O." so friends are recognisable without showing full names. */
export function shortName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "A friend";
  return parts.length === 1 ? parts[0] : `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
}

/** Item value that counts towards the minimum: no delivery fee, and no items a seller failed to supply. */
export function countedItemsKobo(order: Order): number {
  return order.items
    .filter((item) => !item.sellerId || order.sellerDeliveries?.[item.sellerId]?.status !== "cancelled")
    .reduce((sum, item) => sum + item.unitPriceKobo * item.quantity, 0);
}

/**
 * When the buyer really got the order. `order.deliveredAt` can't be used here: it is also set when
 * sellers drop the goods at a collection centre, days before the buyer has them.
 */
function receivedAt(order: Order): string | null {
  if (order.trackingStatus !== "delivered" && order.trackingStatus !== "picked_up") return null;
  const event = order.trackingHistory.find((e) => e.status === "delivered" || e.status === "picked_up");
  return event?.timestamp ?? order.deliveredAt ?? null;
}

export interface OrderProgress {
  step: number;
  note: FriendNote;
  /** The reward can be paid for this order now. */
  ready: boolean;
}

const ON_THE_WAY = new Set(["dispatched", "in_transit", "out_for_delivery", "ready_for_pickup"]);

export function orderProgress(order: Order, minOrderKobo: number, now: number): OrderProgress {
  const wasPaid = order.paymentStatus === "paid" || Boolean(order.paidAt);
  if (!wasPaid) return { step: 0, note: null, ready: false };
  const counted = countedItemsKobo(order);
  if (order.trackingStatus === "cancelled" || order.paymentStatus !== "paid" || counted === 0) {
    return { step: 0, note: "cancelled", ready: false };
  }
  if (counted < minOrderKobo) return { step: 0, note: "below_minimum", ready: false };

  const received = receivedAt(order);
  if (received) {
    const confirmed = order.completedBy === "customer";
    const ready = confirmed || now - Date.parse(received) >= REWARD_WAIT_DAYS * DAY_MS;
    return { step: 3, note: ready ? null : "waiting_confirmation", ready };
  }
  return { step: ON_THE_WAY.has(order.trackingStatus) ? 2 : 1, note: null, ready: false };
}

/** The friend's best order: one that is ready, or else the one furthest along. Newest wins a tie. */
export function bestOrder(
  orders: Order[],
  minOrderKobo: number,
  now: number,
): { order: Order; progress: OrderProgress } | null {
  let best: { order: Order; progress: OrderProgress } | null = null;
  const newestFirst = [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  for (const order of newestFirst) {
    const progress = orderProgress(order, minOrderKobo, now);
    const rank = (p: OrderProgress) => p.step * 4 + (p.ready ? 2 : 0) + (p.note && p.step === 0 ? 1 : 0);
    if (!best || rank(progress) > rank(best.progress)) best = { order, progress };
  }
  return best;
}
