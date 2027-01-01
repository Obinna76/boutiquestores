"use client";

import {
  collection,
  deleteField,
  doc,
  getCountFromServer,
  getDocFromServer,
  getDocsFromServer,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  type DocumentReference,
  type DocumentSnapshot,
  type Unsubscribe,
} from "firebase/firestore";
import { getClientAuth, getClientDb } from "@/lib/firebase/client";
import { recordCacheFor } from "@/lib/data/record-cache";
import { syncRecords, type RecordSync, type SyncedRecord } from "@/lib/data/record-sync";
import { loadServerClock, serverNow } from "@/lib/data/server-clock";
import { STORE_SETTINGS_COLLECTION, STORE_SETTINGS_DOC_ID } from "@/lib/constants/store-status";
import type { Order, Product, ProductLabels, ProductVariant, StoreSettings } from "@/types/store";
import { discountPricing } from "@/lib/utils/discount";

export const SETTINGS_DOC_PATH = [STORE_SETTINGS_COLLECTION, STORE_SETTINGS_DOC_ID] as const;

/** Looks for deleted records again when the admin comes back to the tab, at most this often. */
const DELETED_CHECK_MS = 5 * 60_000;

type AdminSync<T> = Omit<RecordSync<T>, "checkDeleted">;

/**
 * Keeps every order or product in sync. They are all read only once per browser: after that a saved copy
 * is used and only new and changed ones are read. Admin read access is granted by the rules.
 */
function syncCollection<T extends SyncedRecord>(
  kind: "orders" | "products",
  showSavedFirst: boolean,
  onChange: (records: T[]) => void,
  onError: (error: Error) => void,
): AdminSync<T> {
  const auth = getClientAuth();
  const uid = auth.currentUser?.uid ?? "";
  const all = collection(getClientDb(), kind);
  const toRecord = (d: DocumentSnapshot) => ({ ...d.data(), id: d.id }) as unknown as T;

  const sync = syncRecords<T>({
    source: {
      prepare: loadServerClock,
      now: serverNow,
      loadAll: async () => (await getDocsFromServer(all)).docs.map(toRecord),
      listen: (since, onChanges, onFailed) =>
        onSnapshot(
          query(all, where("updatedAt", ">=", since)),
          { includeMetadataChanges: true },
          (snapshot) => {
            const changes = snapshot.docChanges({ includeMetadataChanges: true });
            const upToDate = !snapshot.metadata.fromCache;
            // A change made here counts once the server has it. Until then it could still be refused.
            const changed = changes.filter((c) => c.type !== "removed" && !c.doc.metadata.hasPendingWrites).map((c) => toRecord(c.doc));
            onChanges({ changed, deletedIds: [], upToDate });

            // A record leaves this list when it is deleted, or when a change made here was refused. Look to be sure.
            for (const { doc: gone } of changes.filter((c) => c.type === "removed")) {
              getDocFromServer(gone.ref)
                .then((found) => onChanges({ changed: found.exists() ? [toRecord(found)] : [], deletedIds: found.exists() ? [] : [gone.id], upToDate }))
                .catch(() => undefined);
            }
          },
          onFailed,
        ),
      count: async () => (await getCountFromServer(all)).data().count,
    },
    cache: recordCacheFor<T>(kind, uid, () => uid !== "" && auth.currentUser?.uid === uid),
    onChange,
    onError,
    showSavedFirst,
  });

  let checkedAt = Date.now();
  const onVisible = () => {
    if (document.visibilityState !== "visible" || Date.now() - checkedAt < DELETED_CHECK_MS) return;
    checkedAt = Date.now();
    void sync.checkDeleted();
  };
  document.addEventListener("visibilitychange", onVisible);

  return {
    ...sync,
    stop: () => {
      document.removeEventListener("visibilitychange", onVisible);
      sync.stop();
    },
  };
}

export function syncAdminOrders(onChange: (orders: Order[]) => void, onError: (error: Error) => void): AdminSync<Order> {
  return syncCollection("orders", true, onChange, onError);
}

/** The products on screen, so a save can update them straight away. */
let productSync: AdminSync<Product> | null = null;

/** Every product, published and draft. Stock is edited from this list, so an old saved copy is never shown. */
export function syncAdminProducts(onChange: (products: Product[]) => void, onError: (error: Error) => void): AdminSync<Product> {
  const sync = syncCollection<Product>("products", false, onChange, onError);
  productSync = sync;
  return {
    ...sync,
    stop: () => {
      if (productSync === sync) productSync = null;
      sync.stop();
    },
  };
}

/** Saves a product, then puts what the server now holds on screen: the new values, or the old ones if the save failed. */
async function writeProduct(productId: string, write: (ref: DocumentReference, updatedAt: string) => Promise<void>): Promise<void> {
  const ref = doc(getClientDb(), "products", productId);
  await loadServerClock();
  try {
    await write(ref, new Date(serverNow()).toISOString());
  } finally {
    const saved = await getDocFromServer(ref).catch(() => null);
    // Another save is on its way. It does this again when it finishes.
    if (saved?.exists() && !saved.metadata.hasPendingWrites) {
      productSync?.put({ ...(saved.data() as Omit<Product, "id">), id: saved.id });
    }
  }
}

export function subscribeToStoreSettings(
  onChange: (settings: StoreSettings | null) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    doc(getClientDb(), ...SETTINGS_DOC_PATH),
    (snapshot) => onChange(snapshot.exists() ? (snapshot.data() as StoreSettings) : null),
    onError,
  );
}

/**
 * Saves a product from the admin form. Merges and leaves out the
 * server-maintained `likeCount`, so an admin save never overwrites it.
 */
export async function saveProduct(product: Product): Promise<void> {
  const data: Partial<Product> & Pick<Product, "priceKobo"> = { ...product };
  delete data.id;
  delete data.likeCount;
  // `product.priceKobo` is the normal price. A "custom" discount turns it into the sale price.
  const discounted = (data.discountMode === "custom" || data.discountMode === "default") && !!data.discountPercent;
  const pricing = discounted ? discountPricing(data.priceKobo, data.discountPercent ?? null) : { priceKobo: data.priceKobo };
  await writeProduct(product.id, (ref, updatedAt) =>
    setDoc(
      ref,
      {
        ...data,
        priceKobo: pricing.priceKobo,
        compareAtPriceKobo: "compareAtPriceKobo" in pricing ? pricing.compareAtPriceKobo : deleteField(),
        discountMode: discounted ? data.discountMode : deleteField(),
        discountPercent: discounted ? data.discountPercent : deleteField(),
        discountTagColor: discounted ? (data.discountTagColor ?? deleteField()) : deleteField(),
        productType: data.productType ?? deleteField(),
        updatedAt,
      },
      { merge: true },
    ),
  );
}

export async function saveProductVariants(productId: string, variants: ProductVariant[]): Promise<void> {
  await writeProduct(productId, (ref, updatedAt) => updateDoc(ref, { variants, updatedAt }));
}

export async function saveProductPublished(productId: string, isPublished: boolean): Promise<void> {
  await writeProduct(productId, (ref, updatedAt) => updateDoc(ref, { isPublished, updatedAt }));
}

/** Lets search engines list a product's page, or takes it off. */
export async function saveProductOnGoogle(productId: string, onGoogle: boolean): Promise<void> {
  await writeProduct(productId, (ref, updatedAt) => updateDoc(ref, { onGoogle, updatedAt }));
}

/** Sets who a product is for or its type, leaving everything else as it is. */
export async function saveProductLabels(productId: string, labels: ProductLabels): Promise<void> {
  await writeProduct(productId, (ref, updatedAt) => updateDoc(ref, { ...labels, updatedAt }));
}

export async function saveStoreSettings(settings: StoreSettings): Promise<void> {
  await setDoc(doc(getClientDb(), ...SETTINGS_DOC_PATH), settings, { merge: true });
}

/**
 * Sends an admin order update to the server. Orders are never written from the
 * browser; the server verifies the admin token and applies the change.
 */
/** Admin-only: deletes one order on the server. */
export async function sendOrderDelete(orderId: string): Promise<void> {
  const user = getClientAuth().currentUser;
  if (!user) throw new Error("You must be signed in as an admin.");
  const token = await user.getIdToken();

  const response = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const data = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error ?? "Could not delete the order.");
  }
}

/** Admin-only: deletes every order on the server. Returns how many were removed. */
export async function sendClearAllOrders(): Promise<number> {
  const user = getClientAuth().currentUser;
  if (!user) throw new Error("You must be signed in as an admin.");
  const token = await user.getIdToken();

  const response = await fetch("/api/admin/orders", {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = (await response.json().catch(() => ({}))) as { removed?: number; error?: string };
  if (!response.ok || typeof data.removed !== "number") {
    throw new Error(data.error ?? "Could not clear the orders.");
  }
  return data.removed;
}

export async function sendOrderUpdate(orderId: string, update: unknown): Promise<Order> {
  const user = getClientAuth().currentUser;
  if (!user) throw new Error("You must be signed in as an admin.");
  const token = await user.getIdToken();

  const response = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(update),
  });
  const data = (await response.json()) as { order?: Order; error?: string };
  if (!response.ok || !data.order) {
    throw new Error(data.error ?? "Could not update the order.");
  }
  return data.order;
}

/** Admin decision on a seller's product. Approving also makes it visible in the shop. */
export async function saveProductReview(productId: string, decision: "approved" | "rejected"): Promise<void> {
  await writeProduct(productId, (ref, updatedAt) =>
    updateDoc(ref, { reviewStatus: decision, isPublished: decision === "approved", updatedAt }),
  );
}
