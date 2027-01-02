import type { SellerOrderView } from "@/lib/sellers/seller-orders";
import { countsAsSale } from "@/lib/sellers/order-view";
import type { Product } from "@/types/store";

/** Client-safe. What is on a seller's shelves, worked out from their products and orders. */

/** A product with this many pieces or fewer is running low. */
export const LOW_PIECES = 3;

export type ShelfState = "in" | "low" | "out";

export interface ShelfItem {
  product: Product;
  /** Pieces left, across every size and colour. */
  pieces: number;
  /** What the pieces left would sell for. */
  worthKobo: number;
  state: ShelfState;
  /** Size and colour choices with nothing left. */
  emptyOptions: number;
  /** Pieces in paid orders. */
  sold: number;
  /** When a paid order last included this product. */
  lastSoldAt?: string;
}

export interface Shelf {
  items: ShelfItem[];
  pieces: number;
  worthKobo: number;
  sold: number;
  soldOut: number;
  low: number;
}

export function buildShelf(products: Product[], orders: SellerOrderView[]): Shelf {
  const sales = new Map<string, { quantity: number; at: string }>();
  for (const order of orders.filter(countsAsSale)) {
    for (const line of order.items) {
      const known = sales.get(line.productId) ?? { quantity: 0, at: order.createdAt };
      known.quantity += line.quantity;
      if (order.createdAt > known.at) known.at = order.createdAt;
      sales.set(line.productId, known);
    }
  }

  const items = products.map((product): ShelfItem => {
    const pieces = product.variants.reduce((sum, v) => sum + v.stock, 0);
    const sale = sales.get(product.id);
    return {
      product,
      pieces,
      worthKobo: product.variants.reduce((sum, v) => sum + v.stock * (v.priceOverrideKobo ?? product.priceKobo), 0),
      state: pieces === 0 ? "out" : pieces <= LOW_PIECES ? "low" : "in",
      emptyOptions: product.variants.filter((v) => v.stock === 0).length,
      sold: sale?.quantity ?? 0,
      lastSoldAt: sale?.at,
    };
  });

  return {
    items,
    pieces: items.reduce((sum, i) => sum + i.pieces, 0),
    worthKobo: items.reduce((sum, i) => sum + i.worthKobo, 0),
    // Counted from the orders, so sales of products since removed are still included.
    sold: [...sales.values()].reduce((sum, s) => sum + s.quantity, 0),
    soldOut: items.filter((i) => i.state === "out").length,
    low: items.filter((i) => i.state === "low").length,
  };
}
