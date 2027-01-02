import assert from "node:assert/strict";
import { test } from "node:test";
import { buildShelf } from "@/lib/sellers/inventory";
import { workspacePageFor } from "@/components/partner/workspace-page";
import type { SellerOrderView } from "@/lib/sellers/seller-orders";
import type { Product } from "@/types/store";

const product = (id: string, priceKobo: number, stocks: number[]) =>
  ({ id, priceKobo, variants: stocks.map((stock, i) => ({ sku: `${id}-${i}`, stock })) }) as Product;

const order = (createdAt: string, quantity: number, readyToPack = true, status = "packed") =>
  ({ createdAt, readyToPack, delivery: { status }, items: [{ productId: "a", quantity }] }) as unknown as SellerOrderView;

test("the shelf adds up pieces, worth, sold out and paid sales only", () => {
  const shelf = buildShelf(
    [product("a", 100000, [4, 0]), product("b", 200000, [2]), product("c", 500000, [0, 0])],
    [order("2027-01-01", 2), order("2026-12-01", 1), order("2027-01-02", 5, false), order("2027-01-02", 7, true, "cancelled")],
  );
  assert.equal(shelf.pieces, 6);
  assert.equal(shelf.worthKobo, 800000);
  assert.equal(shelf.soldOut, 1);
  assert.equal(shelf.low, 1);
  assert.equal(shelf.sold, 3);
  assert.equal(shelf.items[0].lastSoldAt, "2027-01-01");
  assert.equal(shelf.items[0].emptyOptions, 1);
});

test("my shop and settings have their own titles", () => {
  assert.equal(workspacePageFor("/sell/shop", new URLSearchParams())?.title, "My shop");
  assert.equal(workspacePageFor("/sell/settings", new URLSearchParams())?.back?.fallback, "/sell/shop");
  assert.equal(workspacePageFor("/sell/settings", new URLSearchParams("section=bank"))?.back?.fallback, "/sell/settings");
});
