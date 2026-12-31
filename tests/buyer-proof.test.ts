import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { read, reset } from "./fake-firebase";
import { ago, fakeInternet, HOUR, seedOrder } from "./helpers";
import { POST as received } from "@/app/api/orders/received/route";
import { POST as refundDetails } from "@/app/api/orders/refund-details/route";
import { POST as sendCode } from "@/app/api/orders/buyer-code/route";
import { buyerCode } from "@/lib/checkout/buyer-proof";
import { notifyOrderPaid } from "@/lib/notifications/events";
import { packagesForRider } from "@/lib/collection/handover";
import type { Order } from "@/types/store";

const post = (body: unknown, uid?: string) =>
  new Request("http://x/", { method: "POST", body: JSON.stringify(body), headers: uid ? { authorization: `Bearer ${uid}` } : {} });
const who = { orderCode: "OGB-1", phone: "0803 123 4567" };
const delivered = {
  userId: "buyer1",
  trackingStatus: "delivered",
  trackingHistory: [{ status: "delivered", timestamp: ago(HOUR) }],
  deliveredAt: ago(HOUR),
  sellerDeliveries: { seller1: { status: "collected", history: [], updatedAt: ago(HOUR) } },
};
beforeEach(() => {
  reset();
  process.env.FIREBASE_PRIVATE_KEY = "secret";
  fakeInternet(({ path }) => (path.startsWith("/bank/resolve") ? { data: { account_name: "OBI EZE", account_number: "0123456789" } } : { data: { status: "pending" } }));
});

test("order code and phone alone cannot confirm delivery", async () => {
  seedOrder("ogb-1", delivered);
  for (const request of [post(who), post(who, "rider1"), post({ ...who, buyerCode: "AAAAAA" })]) {
    const response = await received(request);
    assert.equal(response.status, 403);
    assert.equal((await response.json()).needsCode, true);
  }
  assert.equal(read("orders", "ogb-1").completedAt, undefined);
});

test("the buyer confirms when signed in", async () => {
  seedOrder("ogb-1", delivered);
  assert.equal((await received(post(who, "buyer1"))).status, 200);
  assert.ok(read("orders", "ogb-1").completedAt);
});

test("a guest confirms with the emailed code, typed in any style", async () => {
  seedOrder("ogb-1", { ...delivered, userId: "" });
  const code = buyerCode("ogb-1")!;
  assert.match(code, /^[2-9A-HJKMNP-TV-Z]{6}$/);
  assert.equal((await received(post({ ...who, buyerCode: `${code.slice(0, 3).toLowerCase()} ${code.slice(3)}` }))).status, 200);
});

test("refund bank details need the same proof", async () => {
  const refund = { id: "r1", sellerId: "", amountKobo: 1, status: "awaiting_bank_details", reason: "", createdAt: ago(0), updatedAt: ago(0) };
  seedOrder("ogb-1", { ...delivered, refunds: [refund] });
  const bank = { ...who, refundId: "r1", bankCode: "058", bankName: "GTB", accountNumber: "0123456789" };
  assert.equal((await refundDetails(post(bank, "rider1"))).status, 403);
  assert.equal(read("orders", "ogb-1").refunds[0].status, "awaiting_bank_details");
  assert.equal((await refundDetails(post({ ...bank, buyerCode: buyerCode("ogb-1") }))).status, 200);
  assert.equal(read("orders", "ogb-1").refunds[0].customerBank.accountName, "OBI EZE");
});

test("the code goes only to the buyer's email, once every few minutes", async () => {
  const { emails } = fakeInternet(() => ({ data: {} }));
  seedOrder("ogb-1", delivered);
  const code = buyerCode("ogb-1")!;
  const answer = await sendCode(post(who));
  assert.equal(JSON.stringify(await answer.json()).includes(code), false);
  await sendCode(post(who));
  assert.deepEqual(emails.map((e) => e.to[0]), ["obi@example.com"]);
  assert.ok(emails[0].text.includes(code));

  await notifyOrderPaid({ ...read("orders", "ogb-1"), id: "ogb-1" } as Order);
  for (const email of emails) assert.equal(email.text.includes(code), email.to[0] === "obi@example.com");
});

test("the rider's own data never contains the code or the buyer's email", async () => {
  const { seed } = await import("./fake-firebase");
  seed("riders", "rider1", { state: "enugu" });
  seedOrder("ogb-1", { ...delivered, shopPickups: { seller1: { riderId: "rider1", acceptedAt: ago(HOUR) } } });
  const data = JSON.stringify(await packagesForRider("rider1"));
  assert.ok(data.includes("08031234567"));
  assert.equal(data.includes(buyerCode("ogb-1")!) || data.includes("obi@example.com"), false);
});
