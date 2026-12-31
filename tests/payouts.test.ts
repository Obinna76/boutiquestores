import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { failing, read, reset, seed } from "./fake-firebase";
import { ago, fakeInternet, HOUR, seedOrder } from "./helpers";
import { finishMissingPayouts, payOutOrder, processPayout, releaseAndRetryPayout, retryDuePayouts, settlePayoutByReference } from "@/lib/payouts/payouts";

const PAYOUT = "o1__seller__seller1";
const settled = {
  completedAt: ago(HOUR),
  payoutsDue: true,
  sellerSettlements: { seller1: { grossKobo: 1_000_000, commissionPercent: 10, commissionKobo: 100_000, netKobo: 900_000, status: "ready_for_payout" } },
};
beforeEach(reset);

/** Paystack that remembers transfers and refuses a reference it has seen, like the real one. */
function paystack(results: string[]) {
  const sent = new Map<string, string>();
  const net = fakeInternet(({ path, method, body }) => {
    if (method === "POST" && path === "/transfer") {
      const reference = body.reference as string;
      if (sent.has(reference)) return { status: 400, message: "Please provide a unique reference" };
      sent.set(reference, results.shift() ?? "success");
      return { data: { transfer_code: "T", status: "pending" } };
    }
    const reference = path.split("/").pop()!;
    if (path.startsWith("/transfer/verify/")) {
      const status = sent.get(reference);
      return status ? { data: { status, reference, amount: 1 } } : { status: 404 };
    }
    return { status: 404 };
  });
  return { sent, ...net };
}

test("a closed order whose payout record was never made is finished by the daily job", async () => {
  const { sent } = paystack(["success"]);
  seedOrder("o1", settled);
  failing.add("create:payouts");
  await assert.rejects(payOutOrder("o1"));
  assert.equal(read("payouts", PAYOUT), undefined);
  assert.equal(read("orders", "o1").payoutsDue, true);

  failing.clear();
  assert.equal(await finishMissingPayouts(), 1);
  assert.equal(read("orders", "o1").payoutsDue, false);
  assert.equal(sent.size, 1);
  assert.equal(await finishMissingPayouts(), 0);
  assert.equal(sent.size, 1);
});

test("a transfer Paystack failed is sent again with a new reference, and paid once", async () => {
  const { sent, emails } = paystack(["failed", "success"]);
  seedOrder("o1", settled);
  await payOutOrder("o1");
  const first = read("payouts", PAYOUT).reference;
  await settlePayoutByReference(first);
  assert.equal(read("payouts", PAYOUT).status, "failed");
  assert.notEqual(read("payouts", PAYOUT).reference, first);

  await retryDuePayouts();
  const second = read("payouts", PAYOUT).reference;
  await settlePayoutByReference(second);
  assert.equal(read("payouts", PAYOUT).status, "paid");
  assert.equal(read("orders", "o1").sellerSettlements.seller1.status, "paid");
  assert.equal([...sent.values()].filter((s) => s === "success").length, 1);
  assert.equal(emails.filter((e) => e.subject.includes("sent") && !e.subject.includes("could not")).length, 1);
});

test("repeated or late failure messages never disturb the newer transfer", async () => {
  const { sent } = paystack(["failed", "success", "success"]);
  seedOrder("o1", settled);
  await payOutOrder("o1");
  const first = read("payouts", PAYOUT).reference;
  await Promise.all([settlePayoutByReference(first), settlePayoutByReference(first)]);
  assert.equal(read("payouts", PAYOUT).failedTransfers, 1);
  await processPayout(PAYOUT);
  assert.equal(await settlePayoutByReference(first), null);
  assert.equal(read("payouts", PAYOUT).status, "processing");
  await retryDuePayouts();
  assert.equal(sent.size, 2);
});

test("when Paystack's answer is lost, the same reference is kept so money cannot go twice", async () => {
  let delivered = 0;
  let online = false;
  const references = new Set<unknown>();
  fakeInternet(({ method, body, path }) => {
    if (method === "POST") {
      references.add(body.reference);
      if (delivered === 0) delivered = 1;
      return online ? { status: 400, message: "duplicate" } : "offline";
    }
    return online && path.startsWith("/transfer/verify/") ? { data: { status: "success", reference: "x", amount: 1 } } : "offline";
  });
  seedOrder("o1", settled);
  await payOutOrder("o1");
  assert.equal(read("payouts", PAYOUT).status, "failed");
  online = true;
  await retryDuePayouts();
  assert.equal(read("payouts", PAYOUT).status, "paid");
  assert.equal(references.size, 1);
});

test("a failed check is reported to Paystack so it sends the message again", async () => {
  fakeInternet(() => "offline");
  seed("payouts", PAYOUT, { status: "processing", reference: "r1", orderId: "o1", type: "seller", payeeId: "seller1" });
  await assert.rejects(settlePayoutByReference("r1"));
  assert.equal(read("payouts", PAYOUT).status, "processing");
});

test("after 3 failed transfers a payout waits for an admin", async () => {
  const { sent } = paystack(["failed", "failed", "failed", "success"]);
  seedOrder("o1", settled);
  await payOutOrder("o1");
  for (let i = 0; i < 5; i++) {
    await settlePayoutByReference(read("payouts", PAYOUT).reference).catch(() => undefined);
    await retryDuePayouts();
  }
  assert.equal(sent.size, 3);
  assert.equal(read("payouts", PAYOUT).status, "held");
  await releaseAndRetryPayout(PAYOUT);
  await settlePayoutByReference(read("payouts", PAYOUT).reference);
  assert.equal(read("payouts", PAYOUT).status, "paid");
});
