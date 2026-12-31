import "server-only";
import type { Firestore, Transaction } from "firebase-admin/firestore";
import { STAGE_RANK } from "@/lib/tracking/stage-path";
import type { Order, Product, ProductVariant } from "@/types/store";

/** Items still part of the order. A seller cancelled for missing the deadline has already had their stock returned. */
function activeItems(order: Order) {
  return order.items.filter((item) => !item.sellerId || order.sellerDeliveries?.[item.sellerId]?.status !== "cancelled");
}

/** Every product in the order with the order's quantities added to (1) or taken from (-1) its stock. */
export async function readStockChange(db: Firestore, tx: Transaction, order: Order, direction: 1 | -1) {
  const wanted = activeItems(order);
  const productIds = Array.from(new Set(wanted.map((item) => item.productId)));
  const snaps = await Promise.all(productIds.map((id) => tx.get(db.collection("products").doc(id))));
  let enough = snaps.every((snap) => snap.exists);
  const changes = snaps
    .filter((snap) => snap.exists)
    .map((snap) => {
      const items = wanted.filter((item) => item.productId === snap.id);
      const current = (snap.data() as Product).variants;
      if (items.some((item) => !current.some((v) => v.sku === item.sku))) enough = false;
      const variants: ProductVariant[] = current.map((variant) => {
        const quantity = items.filter((i) => i.sku === variant.sku).reduce((sum, i) => sum + i.quantity, 0);
        if (quantity === 0) return variant;
        const stock = variant.stock + direction * quantity;
        if (stock < 0) enough = false;
        return { ...variant, stock };
      });
      return { ref: snap.ref, variants };
    });
  return { enough, changes };
}

/** The order's items are back on sale. Card orders that failed before `stockReturnedAt` existed always gave theirs back. */
export function isStockReturned(order: Order): boolean {
  return Boolean(order.stockReturnedAt) || (order.paymentMethod === "paystack" && order.paymentStatus === "failed");
}

/** The goods have left the shop, so only a person can say whether they came back. */
function hasLeftShop(order: Order): boolean {
  const left = (status: Order["trackingStatus"]) => (STAGE_RANK[status] ?? 0) >= (STAGE_RANK.dispatched ?? 3);
  return Boolean(order.completedAt) || left(order.trackingStatus) || order.trackingHistory.some((event) => left(event.status));
}

/** Ending this order should put its items back on sale. */
export function shouldReturnStock(order: Order): boolean {
  return !isStockReturned(order) && !hasLeftShop(order);
}
