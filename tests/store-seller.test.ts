import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { all, read, reset, seed } from "./fake-firebase";
import { ago, fakeInternet, HOUR, seedOrder } from "./helpers";
import { deleteSellerRecord } from "@/lib/admin/delete-workers";
import { selfieStatus } from "@/lib/business/selfie-server";
import { completeDueOrders } from "@/lib/sellers/order-completion";
import { createSellerProduct } from "@/lib/sellers/seller-products";
import { isStoreItem, STORE_SELLER_ID } from "@/lib/sellers/store-seller";

beforeEach(reset);

const store = () => seed("sellers", STORE_SELLER_ID, { businessName: "Ogobest Boutique", state: "lagos", status: "approved", commissionPercent: 0 });

const product = (id: string, folder: string) => ({
  id,
  slug: id,
  name: "Dress",
  description: "",
  category: "womens-wear",
  priceKobo: 100_000,
  images: [{ publicId: "x", url: `https://res.cloudinary.com/a/image/upload/${folder}/x.jpg`, alt: "" }],
  variants: [{ sku: "red-m", size: "M", color: "Red", colorHex: "#FF0000", stock: 1 }],
  tags: [],
});

test("the store's products go straight into its shop; other sellers' wait for review", async () => {
  store();
  seed("sellers", "ada", { businessName: "Ada", state: "lagos", status: "approved" });
  const own = await createSellerProduct(STORE_SELLER_ID, product("prod-1", "ogobest/products"));
  assert.equal(own.isPublished, true);
  assert.equal(own.reviewStatus, "approved");
  const other = await createSellerProduct("ada", product("prod-2", "ogobest/sellers/products"));
  assert.equal(other.isPublished, false);
  assert.equal(other.reviewStatus, "pending");
  await assert.rejects(createSellerProduct("ada", product("prod-3", "ogobest/products")));
});

test("a new product keeps only one picture", async () => {
  store();
  seed("sellers", "ada", { businessName: "Ada", state: "lagos", status: "approved" });
  const one = product("prod-4", "ogobest/sellers/products");
  await assert.rejects(createSellerProduct("ada", { ...one, images: [...one.images, ...one.images] }), /one picture/);
});

test("the store's shop cannot be deleted and needs no selfie", async () => {
  store();
  seed("products", "p1", { sellerId: STORE_SELLER_ID });
  assert.equal(await deleteSellerRecord(STORE_SELLER_ID), "store");
  assert.deepEqual(all("products"), ["p1"]);
  assert.equal((await selfieStatus(STORE_SELLER_ID)).required, false);
  assert.equal(isStoreItem(undefined), true);
  assert.equal(isStoreItem("ada"), false);
});

test("a finished order owes the store nothing", async () => {
  fakeInternet(() => ({ status: 404 }));
  store();
  const day = 24 * HOUR;
  seedOrder("o1", {
    paidAt: ago(6 * day),
    deliveredAt: ago(5 * day),
    trackingStatus: "delivered",
    trackingHistory: [{ status: "delivered", timestamp: ago(4 * day) }],
    sellerIds: [STORE_SELLER_ID],
    sellerDeliveries: { [STORE_SELLER_ID]: { status: "collected", history: [], updatedAt: ago(5 * day) } },
    items: [{ productId: "p1", sku: "red-m", quantity: 1, unitPriceKobo: 100_000, name: "Dress", sellerId: STORE_SELLER_ID }],
  });
  assert.equal(await completeDueOrders(), 1);
  assert.deepEqual(read("orders", "o1").sellerSettlements, {});
  assert.deepEqual(all("payouts"), []);
});
