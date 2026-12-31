"use client";

import type { Order, OrderRefund } from "@/types/store";
import { getClientAuth } from "@/lib/firebase/client";

const SESSION_KEY = "ogobest-tracking-session";

/** GET for the signed-in user's own orders. Throws when not signed in. */
async function fetchWithSession<T>(path: string): Promise<T> {
  const user = getClientAuth().currentUser;
  if (!user) throw new Error("Please log in first.");
  const token = await user.getIdToken();
  const response = await fetch(path, { headers: { Authorization: `Bearer ${token}` } });
  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) throw new Error(data.error ?? "Could not load your orders.");
  return data;
}

/** The signed-in user's orders, newest first. No order code or phone needed. */
export async function fetchMyOrders(): Promise<Order[]> {
  const data = await fetchWithSession<{ orders: Order[] }>("/api/orders/mine");
  return data.orders;
}

/** One of the signed-in user's orders. Rejects when it isn't theirs. */
export async function fetchMyOrder(orderId: string): Promise<Order> {
  const data = await fetchWithSession<{ order: Order }>(`/api/orders/mine/${encodeURIComponent(orderId)}`);
  return data.order;
}

interface TrackingSession {
  orderCode: string;
  phone: string;
}

export async function lookupOrder(orderCode: string, phone: string): Promise<Order> {
  const response = await fetch("/api/orders/lookup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ orderCode, phone }),
  });
  const data = (await response.json()) as { order?: Order; error?: string };
  if (!response.ok || !data.order) {
    throw new Error(data.error ?? "Order not found.");
  }
  return data.order;
}

/** Remembers the order just placed or looked up, so the order page can open and reload without asking again. */
export function saveTrackingSession(session: TrackingSession): void {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Storage can be unavailable (private mode); the detail page will ask for lookup again.
  }
}

export function getTrackingSession(): TrackingSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as TrackingSession) : null;
  } catch {
    return null;
  }
}

/** Pages that keep the remembered order: the order itself, and checkout, which leads to it. */
const KEEPS_TRACKING = /^\/(orders|checkout)(\/|$)/;

/** Call on every page view. Forgets the remembered order once the customer moves on to another page. */
export function forgetTrackingOutsideOrder(pathname: string): void {
  if (KEEPS_TRACKING.test(pathname)) return;
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Storage is unavailable, so nothing was remembered.
  }
}

/** The server could not tell that this is the buyer, so the emailed code is needed. */
export class BuyerCodeNeeded extends Error {}

/** Sends something only the buyer may do. A signed-in buyer is recognised by their account. */
async function postAsBuyer<T>(path: string, body: Record<string, unknown>, fallback: string): Promise<T> {
  const token = await getClientAuth().currentUser?.getIdToken().catch(() => null);
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string; needsCode?: boolean };
  if (!response.ok) {
    const message = data.error ?? fallback;
    throw data.needsCode ? new BuyerCodeNeeded(message) : new Error(message);
  }
  return data;
}

/** Customer confirms receipt. Returns the completion time. */
export async function confirmOrderReceived(orderCode: string, phone: string, buyerCode?: string): Promise<string> {
  const data = await postAsBuyer<{ completedAt: string }>(
    "/api/orders/received",
    { orderCode, phone, buyerCode },
    "Could not confirm receipt. Try again.",
  );
  return data.completedAt;
}

/** Emails the buyer's private code to the address on the order. */
export async function requestBuyerCode(orderCode: string, phone: string): Promise<void> {
  await postAsBuyer("/api/orders/buyer-code", { orderCode, phone }, "Could not send your code. Try again.");
}

export interface PublicBank {
  name: string;
  code: string;
}

export async function fetchPublicBanks(): Promise<PublicBank[]> {
  const response = await fetch("/api/banks");
  const data = (await response.json().catch(() => ({}))) as { banks?: PublicBank[]; error?: string };
  if (!response.ok || !data.banks) throw new Error(data.error ?? "Could not load banks.");
  return data.banks;
}

/** Customer sends the bank account for a refund. Returns the updated refund. */
export async function submitRefundDetails(input: {
  orderCode: string;
  phone: string;
  refundId: string;
  bankCode: string;
  bankName: string;
  accountNumber: string;
  buyerCode?: string;
}): Promise<OrderRefund> {
  const data = await postAsBuyer<{ refund: OrderRefund }>(
    "/api/orders/refund-details",
    { ...input },
    "Could not send your bank details.",
  );
  return data.refund;
}
