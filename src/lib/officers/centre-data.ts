import "server-only";
import type { DocumentSnapshot, Firestore } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTION_CENTERS_COLLECTION } from "@/lib/collection/centers";
import { normaliseDeliveryDays } from "@/lib/collection/schedule";
import { stateName } from "@/lib/constants/nigeria-states";
import { nextSince } from "@/lib/data/changed-since";
import type { Order, Seller } from "@/types/store";

/**
 * An order as a collection officer may see it: only this state's sellers' parts,
 * and the buyer's first name only. No phone, email, address, payment references or other sellers.
 */
export type OfficerOrder = Pick<
  Order,
  | "id"
  | "orderCode"
  | "createdAt"
  | "items"
  | "sellerIds"
  | "sellerDeliveries"
  | "handovers"
  | "dispatchedBuckets"
  | "deliveryState"
  | "sameStateDelivery"
  | "paymentMethod"
  | "paymentStatus"
  | "deliveredAt"
  | "completedAt"
> & { customer: { fullName: string } };

export interface OfficerSeller {
  id: string;
  businessName: string;
  state?: string;
  whatsappNumber?: string;
}

export interface OfficerCentreData {
  state: string;
  stateName: string;
  deliveryDays: number[];
  /** Every state's delivery days, for dating buckets. */
  centres: { stateId: string; deliveryDays: number[] }[];
  sellers: OfficerSeller[];
  orders: OfficerOrder[];
  /** Send back as `since` to get only what changed after this load. */
  asOf: string;
}

/** What changed since the last check: only the changed orders, and the sellers on them. */
export type OfficerCentreChanges = Pick<OfficerCentreData, "sellers" | "orders" | "asOf">;

/** Firestore allows 30 values in one `array-contains-any`. */
const SELLERS_PER_QUERY = 30;

function requireDb(): Firestore {
  const db = getAdminDb();
  if (!db) throw new Error("Firebase is not configured.");
  return db;
}

function toOfficerSeller(doc: DocumentSnapshot, state: string): OfficerSeller {
  const s = doc.data() as Partial<Seller>;
  return { id: doc.id, businessName: s.businessName ?? "Seller", state, whatsappNumber: s.whatsappNumber };
}

/** The officer's view of an order, or null when none of its sellers are in the state. */
function toOfficerOrder(doc: DocumentSnapshot, inState: ReadonlySet<string>): OfficerOrder | null {
  const order = { ...(doc.data() as Omit<Order, "id">), id: doc.id } as Order;
  const ids = (order.sellerIds ?? []).filter((id) => inState.has(id));
  if (ids.length === 0) return null;
  const keep = <T>(record: Record<string, T> | undefined): Record<string, T> | undefined =>
    record ? Object.fromEntries(Object.entries(record).filter(([id]) => inState.has(id))) : undefined;
  return {
    id: order.id,
    orderCode: order.orderCode,
    createdAt: order.createdAt,
    items: order.items.filter((i) => i.sellerId && inState.has(i.sellerId)),
    sellerIds: ids,
    sellerDeliveries: keep(order.sellerDeliveries),
    handovers: keep(order.handovers),
    dispatchedBuckets: keep(order.dispatchedBuckets),
    deliveryState: order.deliveryState,
    sameStateDelivery: order.sameStateDelivery,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    deliveredAt: order.deliveredAt,
    completedAt: order.completedAt,
    customer: { fullName: (order.customer?.fullName ?? "").split(" ")[0] ?? "" },
  };
}

/** Only the orders changed since `since`. Reads nothing else when nothing changed. */
export async function getOfficerCentreChanges(state: string, since: string): Promise<OfficerCentreChanges> {
  const db = requireDb();
  const asOf = nextSince();
  const changed = await db.collection("orders").where("updatedAt", ">=", since).get();
  const sellerIds = [...new Set(changed.docs.flatMap((d) => (d.data().sellerIds as string[] | undefined) ?? []))];
  if (sellerIds.length === 0) return { sellers: [], orders: [], asOf };

  const sellerDocs = await db.getAll(...sellerIds.map((id) => db.collection("sellers").doc(id)));
  const sellers = sellerDocs.filter((d) => d.exists && d.data()?.state === state).map((d) => toOfficerSeller(d, state));
  const inState = new Set(sellers.map((s) => s.id));
  return { sellers, orders: changed.docs.flatMap((d) => toOfficerOrder(d, inState) ?? []), asOf };
}

/** Everything one state's officer needs to run the centre. Filtered on the server by the officer's state. */
export async function getOfficerCentreData(state: string): Promise<OfficerCentreData> {
  const db = requireDb();
  const asOf = nextSince();

  const [sellerSnap, centresSnap] = await Promise.all([
    db.collection("sellers").where("state", "==", state).get(),
    db.collection(COLLECTION_CENTERS_COLLECTION).get(),
  ]);
  // Delivery days of every state: buckets for other states are dated by the destination’s days.
  const centres = centresSnap.docs.map((d) => ({
    stateId: d.id,
    deliveryDays: normaliseDeliveryDays(d.data()?.deliveryDays),
  }));

  const sellers = sellerSnap.docs.map((d) => toOfficerSeller(d, state));
  const inState = new Set(sellers.map((s) => s.id));

  // Only orders with a seller in this state are read. One order can match two groups, so it is kept once.
  const ids = [...inState];
  const groups = Array.from({ length: Math.ceil(ids.length / SELLERS_PER_QUERY) }, (_, i) =>
    ids.slice(i * SELLERS_PER_QUERY, (i + 1) * SELLERS_PER_QUERY),
  );
  const orderSnaps = await Promise.all(
    groups.map((group) => db.collection("orders").where("sellerIds", "array-contains-any", group).get()),
  );
  const found = new Map<string, OfficerOrder>();
  for (const doc of orderSnaps.flatMap((snap) => snap.docs)) {
    const order = found.has(doc.id) ? null : toOfficerOrder(doc, inState);
    if (order) found.set(doc.id, order);
  }

  return {
    state,
    stateName: stateName(state),
    deliveryDays: centres.find((c) => c.stateId === state)?.deliveryDays ?? [],
    centres,
    sellers,
    orders: [...found.values()],
    asOf,
  };
}
