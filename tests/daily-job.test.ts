import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { all, failing, read, reset, seed } from "./fake-firebase";
import { ago, fakeInternet, HOUR, seedOrder, seedProduct } from "./helpers";
import { GET } from "@/app/api/cron/complete-orders/route";
import { POST as webhook } from "@/app/api/paystack/webhook/route";
import { POST as lookup } from "@/app/api/orders/lookup/route";
import { alertAdmin } from "@/lib/notifications/admin-alert";
import { notifyOnce } from "@/lib/notifications/notify";
import { lookBackFrom } from "@/lib/utils/daily-window";
import { clearOldLimits, limitPerHour } from "@/lib/utils/rate-limit";
import { createHmac } from "node:crypto";

const run = (secret = "cron") => GET(new Request("http://x/", { headers: { authorization: `Bearer ${secret}` } }));
const DAY = 24 * HOUR;
beforeEach(() => {
  reset();
  process.env.CRON_SECRET = "cron";
  process.env.ADMIN_NOTIFY_EMAIL = "owner@example.com";
  process.env.FIREBASE_PRIVATE_KEY = "secret";
});

test("one failing step does not stop the others, and the admin is told", async () => {
  const { emails } = fakeInternet(() => ({ data: { status: "abandoned", amount: 0, currency: "NGN" } }));
  seedProduct(3);
  seedOrder("o1", { paymentStatus: "pending", trackingStatus: "order_placed", paidAt: null, createdAt: ago(3 * HOUR) });
  failing.add("query:payouts");
  const response = await run();
  const result = await response.json();
  assert.equal(response.status, 500);
  assert.equal(result.problems.length, 1);
  assert.equal(read("orders", "o1").paymentStatus, "failed");
  assert.equal(read("products", "p1").variants[0].stock, 5);
  assert.deepEqual(emails.map((e) => e.to[0]), ["owner@example.com"]);
});

test("a normal day closes the order, pays the seller and reports no problem", async () => {
  fakeInternet(() => ({ data: { status: "success", transfer_code: "T", reference: "x", amount: 1 } }));
  seedOrder("o1", {
    paidAt: ago(6 * DAY),
    deliveredAt: ago(5 * DAY),
    trackingStatus: "delivered",
    trackingHistory: [{ status: "delivered", timestamp: ago(4 * DAY) }],
    sellerDeliveries: { seller1: { status: "collected", history: [], updatedAt: ago(5 * DAY) } },
  });
  const response = await run();
  assert.deepEqual((await response.json()).problems, []);
  assert.equal(response.status, 200);
  assert.equal(read("orders", "o1").completedBy, "auto");
  assert.equal(read("orders", "o1").payoutsDue, false);
  assert.equal(read("payouts", "o1__seller__seller1").status, "paid");
});

test("one bad order is reported, and the other orders are still handled", async () => {
  const { emails } = fakeInternet(() => ({ status: 404, message: "none" }));
  const unpaid = { paymentStatus: "pending", trackingStatus: "order_placed", paidAt: null, createdAt: ago(3 * HOUR) };
  seedProduct(3);
  seedOrder("bad", { ...unpaid, items: null });
  seedOrder("good", unpaid);
  const { problems } = await (await run()).json();
  assert.equal(problems.length, 1);
  assert.match(problems[0], /could not handle bad /);
  assert.equal(read("orders", "good").paymentStatus, "failed");
  assert.equal(emails.length, 1);
});

test("an email is still sent when its record cannot be saved", async () => {
  const { emails } = fakeInternet(() => ({}));
  const build = () => ({ category: "orders" as const, to: "a@example.com", subject: "S", html: "h", text: "t" });
  await notifyOnce("k1", build);
  await notifyOnce("k1", build);
  assert.equal(emails.length, 1);
  failing.add("create:notifications");
  await notifyOnce("k2", build);
  assert.equal(emails.length, 2);
});

test("the wrong secret is refused", async () => {
  assert.equal((await run("wrong")).status, 401);
});

test("jobs look back a limited time, and at everything on the first of the month", () => {
  assert.equal(lookBackFrom(new Date("2027-01-15T08:30:00Z"), 10), "2027-01-05T08:30:00.000Z");
  assert.equal(lookBackFrom(new Date("2027-02-01T08:30:00Z"), 10), "");
});

test("a problem is emailed once a day, even when the database is down", async () => {
  const { emails } = fakeInternet(() => ({}));
  await alertAdmin("k", "Title", ["Line"]);
  await alertAdmin("k", "Title", ["Line"]);
  assert.equal(emails.length, 1);
  failing.add("create:notifications");
  await alertAdmin("other", "Title", ["Line"]);
  assert.equal(emails.length, 2);
});

test("money with no order, or the wrong amount, is reported", async () => {
  const { emails } = fakeInternet(() => ({ data: { status: "success", amount: 500, currency: "NGN" } }));
  seedOrder("o1", { paymentStatus: "pending" });
  for (const reference of ["gone", "o1"]) {
    const body = JSON.stringify({ event: "charge.success", data: { reference } });
    const signature = createHmac("sha512", "sk_test").update(body).digest("hex");
    const response = await webhook(new Request("http://x/", { method: "POST", body, headers: { "x-paystack-signature": signature } }));
    assert.equal(response.status, 200);
  }
  assert.equal(emails.length, 2);
  assert.equal(read("orders", "o1").paymentStatus, "pending");
});

test("order limit: counts one network, tells once, leaves others alone, and is cleaned up", async () => {
  const from = (ip: string) => new Request("http://x/", { headers: { "x-real-ip": ip } });
  const results = [];
  for (let i = 0; i < 5; i++) results.push(await limitPerHour(from("1.1.1.1"), "checkout", 3));
  assert.deepEqual(results.map((r) => r.blocked?.status ?? 200), [200, 200, 200, 429, 429]);
  assert.deepEqual(results.map((r) => r.reached), [false, false, false, true, false]);
  assert.equal((await limitPerHour(from("2.2.2.2"), "checkout", 3)).blocked, null);
  assert.equal(JSON.stringify(all("requestLimits")).includes("1.1.1.1"), false);
  failing.add("get:requestLimits");
  assert.equal((await limitPerHour(from("1.1.1.1"), "checkout", 3)).blocked, null);
  seed("requestLimits", "old", { count: 1, expiresAt: ago(HOUR) });
  assert.equal(await clearOldLimits(), 1);
});

test("repeated order lookups are slowed down", async () => {
  const ask = () => lookup(new Request("http://x/", { method: "POST", body: JSON.stringify({ orderCode: "NOPE", phone: "08030000000" }), headers: { "x-real-ip": "9.9.9.9" } }));
  const answers = [];
  for (let i = 0; i < 41; i++) answers.push((await ask()).status);
  assert.equal(answers[39], 404);
  assert.equal(answers[40], 429);
});
