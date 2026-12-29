"use client";

import {
  collection,
  deleteField,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from "firebase/firestore";
import { getClientAuth, getClientDb } from "@/lib/firebase/client";
import { STORE_SETTINGS_COLLECTION, STORE_SETTINGS_DOC_ID } from "@/lib/constants/store-status";
import type { Order, Product, ProductLabels, ProductVariant, StoreSettings } from "@/types/store";
import { discountPricing } from "@/lib/utils/discount";

export const SETTINGS_DOC_PATH = [STORE_SETTINGS_COLLECTION, STORE_SETTINGS_DOC_ID] as const;

/**
 * Live subscription to every product (published and draft). Admin read access
 * is granted by the Firestore rules via the `admin` custom claim.
 */
export function subscribeToAdminProducts(
  onChange: (products: Product[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    collection(getClientDb(), "products"),
    (snapshot) => {
      const products = snapshot.docs
        .map((d) => ({ ...(d.data() as Omit<Product, "id">), id: d.id }) as Product)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onChange(products);
    },
    onError,
  );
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
 * Saves a product from the admin form. Merges, so the server-maintained
 * `likeCount` is never overwritten by an admin save.
 */
export async function saveProduct(product: Product): Promise<void> {
  const { id, ...data } = product;
  // `product.priceKobo` is the normal price. A "custom" discount turns it into the sale price.
  const discounted = (data.discountMode === "custom" || data.discountMode === "default") && !!data.discountPercent;
  const pricing = discounted ? discountPricing(data.priceKobo, data.discountPercent ?? null) : { priceKobo: data.priceKobo };
  await setDoc(
    doc(getClientDb(), "products", id),
    {
      ...data,
      priceKobo: pricing.priceKobo,
      compareAtPriceKobo: "compareAtPriceKobo" in pricing ? pricing.compareAtPriceKobo : deleteField(),
      discountMode: discounted ? data.discountMode : deleteField(),
      discountPercent: discounted ? data.discountPercent : deleteField(),
      discountTagColor: discounted ? (data.discountTagColor ?? deleteField()) : deleteField(),
      productType: data.productType ?? deleteField(),
    },
    { merge: true },
  );
}

export async function saveProductVariants(
  productId: string,
  variants: ProductVariant[],
): Promise<void> {
  await updateDoc(doc(getClientDb(), "products", productId), {
    variants,
    updatedAt: new Date().toISOString(),
  });
}

export async function saveProductPublished(
  productId: string,
  isPublished: boolean,
): Promise<void> {
  await updateDoc(doc(getClientDb(), "products", productId), {
    isPublished,
    updatedAt: new Date().toISOString(),
  });
}

/** Sets who a product is for or its type, leaving everything else as it is. */
export async function saveProductLabels(productId: string, labels: ProductLabels): Promise<void> {
  await updateDoc(doc(getClientDb(), "products", productId), {
    ...labels,
    updatedAt: new Date().toISOString(),
  });
}

export async function saveStoreSettings(settings: StoreSettings): Promise<void> {
  await setDoc(doc(getClientDb(), ...SETTINGS_DOC_PATH), settings, { merge: true });
}

/** Live subscription to all orders. Admin read access is granted by the rules. */
export function subscribeToAdminOrders(
  onChange: (orders: Order[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    collection(getClientDb(), "orders"),
    (snapshot) => {
      const orders = snapshot.docs
        .map((d) => ({ ...(d.data() as Omit<Order, "id">), id: d.id }) as Order)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onChange(orders);
    },
    onError,
  );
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
export async function saveProductReview(
  productId: string,
  decision: "approved" | "rejected",
): Promise<void> {
  await updateDoc(doc(getClientDb(), "products", productId), {
    reviewStatus: decision,
    isPublished: decision === "approved",
    updatedAt: new Date().toISOString(),
  });
}
