import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { read, reset, seed } from "./fake-firebase";
import { GET as myCode } from "@/app/api/referrals/code/route";
import { promotionSchema } from "@/lib/promotions/schema";
import { REFERRAL_LINK } from "@/lib/promotions/types";
import { isReferralCode } from "@/lib/referrals/model";

const accepts = (over: Record<string, unknown>) =>
  promotionSchema.safeParse({
    name: "Invite",
    channel: "post_only",
    subject: "Hello",
    preheader: "",
    headline: "Invite friends",
    body: "Earn rewards.",
    heroImageUrl: "",
    ctaLabel: "Share my link",
    ctaUrl: REFERRAL_LINK,
    banner: { enabled: false, text: "", startsAt: null, endsAt: null },
    ...over,
  }).success;
const codeFor = async (uid: string) => {
  const response = await myCode(new Request("https://shop.test/api/referrals/code", { headers: { Authorization: `Bearer ${uid}` } }));
  assert.equal(response.status, 200);
  return ((await response.json()) as { code: string }).code;
};
beforeEach(reset);

test("a post can use the customer's referral link, with or without button text", () => {
  assert.equal(accepts({}), true);
  assert.equal(accepts({ ctaLabel: "" }), true);
});

test("an email cannot use the customer's referral link", () => {
  assert.equal(accepts({ channel: "email" }), false);
  assert.equal(accepts({ channel: "email", ctaUrl: "https://shop.test/sale" }), true);
});

test("custom links keep their rules", () => {
  assert.equal(accepts({ ctaUrl: "https://shop.test/sale" }), true);
  assert.equal(accepts({ ctaUrl: "https://shop.test/sale", ctaLabel: "" }), false);
  assert.equal(accepts({ ctaUrl: "" }), false);
  assert.equal(accepts({ ctaUrl: "javascript:alert(1)" }), false);
});

test("each customer gets their own code, and it stays the same", async () => {
  seed("users", "ada", { name: "Ada Obi" });
  seed("users", "obi", { name: "Obi Eze" });
  const ada = await codeFor("ada");
  assert.ok(isReferralCode(ada));
  assert.equal(await codeFor("ada"), ada);
  assert.notEqual(await codeFor("obi"), ada);
  assert.equal(read("referralCodes", ada).uid, "ada");
});

test("the code needs a signed-in customer", async () => {
  assert.equal((await myCode(new Request("https://shop.test/api/referrals/code"))).status, 401);
});
