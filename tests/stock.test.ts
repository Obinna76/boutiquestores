import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { read, reset, seed } from "./fake-firebase";
import { ago, fakeInternet, HOUR, seedOrder, seedProduct } from "./helpers";
import { GET as callback } from "@/app/api/paystack/callback/route";
import { deleteAllOrders, deleteOrder } from "@/lib/checkout/delete-orders";
import { markOrderPaid, releaseUnpaidOrder } from "@/lib/checkout/payments";
import { releaseStaleOrders, releaseStaleTransfers } from "@/lib/checkout/release-orders";
import { updateOrder } from "@/lib/checkout/update-order";
import { cancelOverdueSellerItems } from "@/lib/sellers/delivery-deadline";

// The order holds 2 pieces and 3 are left on the shelf.
const stock = () => read("products", "p1").variants[0].stock;
const transfer = { paymentMethod: "bank_transfer", paymentStatus: "awaiting_transfer", trackingStatus: "order_placed", paidAt: null };
const card = { paymentStatus: "pending", trackingStatus: "order_placed", paidAt: null };
const cancel = (id: string) => updateOrder(id, { type: "checkpoint", status: "cancelled", location: "Shop" });
beforeEach(() => {
  reset();
  seedProduct(3);
  fakeInternet(() => ({ data: { status: "abandoned", amount: 0, currency: "NGN" } }));
});

test("cancelling returns stock once, however it is repeated", async () => {
  seedOrder("o1", transfer);
  await cancel("o1");
  assert.equal(stock(), 5);
  assert.equal(read("orders", "o1").paymentStatus, "failed");
  await cancel("o1");
  await updateOrder("o1", { type: "payment", paymentStatus: "refunded" });
  await releaseUnpaidOrder("o1", "again");
  await deleteOrder("o1");
  assert.equal(stock(), 5);
});

test("a cancelled order that is paid after all takes its stock again", async () => {
  seedOrder("o1", transfer);
  await cancel("o1");
  const opened = await updateOrder("o1", { type: "payment", paymentStatus: "paid" });
  assert.equal(opened.trackingStatus, "payment_confirmed");
  assert.equal(stock(), 3);
  assert.equal(read("orders", "o1").stockReturnedAt, undefined);
  await cancel("o1");
  assert.equal(stock(), 5);
});

test("it cannot open again when the items were sold", async () => {
  seedOrder("o1", transfer);
  await cancel("o1");
  seedProduct(1);
  await assert.rejects(updateOrder("o1", { type: "payment", paymentStatus: "paid" }), /sold since/);
  assert.equal(stock(), 1);
  assert.equal(read("orders", "o1").paymentStatus, "failed");
});

test("goods that already left the shop are not put back on sale", async () => {
  seedOrder("o1", { trackingStatus: "in_transit", trackingHistory: [{ status: "in_transit", timestamp: ago(HOUR) }] });
  await cancel("o1");
  await deleteOrder("o1");
  assert.equal(stock(), 3);
});

test("deleting returns stock, one by one or all together", async () => {
  seedOrder("o1", transfer);
  seedOrder("o2", {});
  seedOrder("o3", { trackingStatus: "delivered", completedAt: ago(HOUR) });
  await deleteOrder("o1");
  assert.equal(stock(), 5);
  assert.equal(await deleteAllOrders(), 2);
  assert.equal(stock(), 7);
});

test("an old failed card order gave its stock back already, so deleting adds nothing", async () => {
  seedOrder("o1", { ...card, paymentStatus: "failed", trackingStatus: "cancelled" });
  await deleteOrder("o1");
  assert.equal(stock(), 3);
});

test("a late card payment brings the order back and takes the stock once", async () => {
  seedOrder("o1", card);
  await releaseUnpaidOrder("o1", "not paid");
  assert.equal(stock(), 5);
  await Promise.all([markOrderPaid("o1", "o1"), markOrderPaid("o1", "o1")]);
  assert.equal(stock(), 3);
  assert.equal(read("orders", "o1").paymentStatus, "paid");
});

test("a seller's missed deadline after a cancel does not return stock twice", async () => {
  seedOrder("o1", { paidAt: ago(30 * HOUR), sellerDeliveries: {} });
  await cancel("o1");
  assert.equal(stock(), 5);
  await cancelOverdueSellerItems();
  assert.equal(stock(), 5);
});

test("a missed deadline first, then a cancel, returns stock once", async () => {
  seedOrder("o1", { paidAt: ago(30 * HOUR), sellerDeliveries: {} });
  await cancelOverdueSellerItems();
  assert.equal(stock(), 5);
  await cancel("o1");
  assert.equal(stock(), 5);
});

test("the daily job cancels old unpaid orders and leaves new, paid and very old ones", async () => {
  const day = 24 * HOUR;
  seedOrder("card", { ...card, createdAt: ago(3 * HOUR) });
  seedOrder("new", { ...transfer, createdAt: ago(6 * day) });
  seedOrder("late", { ...transfer, createdAt: ago(8 * day) });
  seedOrder("ancient", { ...transfer, createdAt: ago(40 * day) });
  seedOrder("paid", { paymentMethod: "bank_transfer", createdAt: ago(8 * day) });
  assert.equal(await releaseStaleOrders(), 1);
  assert.equal(await releaseStaleTransfers(), 1);
  assert.equal(stock(), 7);
  assert.deepEqual(["card", "new", "late", "ancient", "paid"].map((id) => read("orders", id).paymentStatus), ["failed", "awaiting_transfer", "failed", "awaiting_transfer", "paid"]);
});

test("a buyer returning while Paystack is still working keeps the order", async () => {
  for (const [status, page, payment] of [["pending", "processing", "pending"], ["ongoing", "processing", "pending"], ["abandoned", "failed", "failed"]]) {
    fakeInternet(() => ({ data: { status, amount: 1_100_000, currency: "NGN" } }));
    seedOrder("o1", card);
    const response = await callback(new Request("http://x/?reference=o1"));
    assert.ok(response.headers.get("location")!.endsWith(`status=${page}`));
    assert.equal(read("orders", "o1").paymentStatus, payment);
  }
  assert.equal(stock(), 5);
});

test("wallet money still goes back when an order is cancelled", async () => {
  seed("wallets", "buyer1", { balanceKobo: 0 });
  seedOrder("o1", { ...card, userId: "buyer1", walletKobo: 50_000 });
  await releaseUnpaidOrder("o1", "not paid");
  assert.equal(read("wallets", "buyer1").balanceKobo, 50_000);
});
