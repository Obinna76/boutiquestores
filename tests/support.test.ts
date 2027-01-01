import assert from "node:assert/strict";
import { Resolver } from "node:dns/promises";
import { beforeEach, mock, test } from "node:test";
import { all, read, reset, seed } from "./fake-firebase";
import { fakeInternet } from "./helpers";
import { POST } from "@/app/api/support/chat/route";
import { answerQuestion } from "@/lib/support/answer";
import {
  closeChatAsAdmin,
  deleteChatAsAdmin,
  deleteExpiredChats,
  endCustomerChat,
  joinChat,
  listOpenChats,
  pollCustomerChat,
  startCustomerChat,
  waitingText,
} from "@/lib/support/chat-store";
import { nextOpening } from "@/lib/support/knowledge";

const HOUR = 60 * 60_000;
const guest = { name: "Ada Obi", email: "ada@example.com", uid: null };
const at = (time: string) => new Date(time);

let network = 0;
const ask = (body: unknown, from = `10.0.0.${(network += 1)}`) =>
  POST(new Request("https://shop.test/api/support/chat", { method: "POST", headers: { "x-real-ip": from }, body: JSON.stringify(body) }));

beforeEach(() => {
  reset();
  mock.restoreAll();
  mock.method(Resolver.prototype, "resolveMx", async () => [{ exchange: "mail.example.com", priority: 1 }]);
  process.env.ADMIN_NOTIFY_EMAIL = "admin@example.com";
});

/** Makes a chat look as if its last activity was this many hours ago. */
function age(chatId: string, hours: number) {
  seed("supportChats", chatId, { ...read("supportChats", chatId), updatedAt: new Date(Date.now() - hours * HOUR).toISOString() });
}

test("asking for a person emails the admin once, with who it is and what they said", async () => {
  const { emails } = fakeInternet(() => ({}));
  const response = await ask({ name: "Ada Obi", email: "ada@example.com", message: "My order is <late>" });
  assert.equal(response.status, 200);
  assert.equal(emails.length, 1);
  const [email] = emails as unknown as { to: string[]; text: string; html: string; reply_to: string }[];
  assert.deepEqual(email.to, ["admin@example.com"]);
  assert.equal(email.reply_to, "ada@example.com");
  for (const part of ["Ada Obi", "ada@example.com", "My order is <late>"]) assert.ok(email.text.includes(part));
  assert.ok(email.html.includes("&lt;late&gt;"));
  assert.match(email.text, /\?tab=support/);
});

test("a chat still starts when there is no admin email, or the email service is down", async () => {
  const { emails } = fakeInternet(() => ({}));
  delete process.env.ADMIN_NOTIFY_EMAIL;
  assert.equal((await ask({ name: "Ada Obi", email: "ada@example.com" })).status, 200);
  assert.equal(emails.length, 0);
  process.env.ADMIN_NOTIFY_EMAIL = "admin@example.com";
  globalThis.fetch = (async () => { throw new Error("offline"); }) as typeof fetch;
  assert.equal((await ask({ name: "Ada Obi", email: "ada@example.com" })).status, 200);
  assert.equal(all("supportChats").length, 2);
});

test("many requests from one network stop the emails but not the chats", async () => {
  const { emails } = fakeInternet(() => ({}));
  const realNow = Date.now;
  const start = Math.ceil(realNow() / HOUR) * HOUR;
  try {
    for (let i = 0; i < 24; i += 1) {
      // Two minutes apart, so the separate ten-minute brake is not what stops them.
      Date.now = () => start + i * 2 * 60_000;
      assert.equal((await ask({ name: "Ada Obi", email: "ada@example.com" }, "10.9.9.9")).status, 200);
    }
  } finally {
    Date.now = realNow;
  }
  assert.equal(emails.length, 20);
});

test("a guest's email is checked like a new account's", async () => {
  const { emails } = fakeInternet(() => ({}));
  const typo = await ask({ name: "Ada Obi", email: "ada@gmial.com" });
  assert.equal(typo.status, 400);
  assert.match((await typo.json()).error, /gmail\.com/);
  mock.method(Resolver.prototype, "resolveMx", async () => { throw Object.assign(new Error("no"), { code: "ENOTFOUND" }); });
  assert.equal((await ask({ name: "Ada Obi", email: "ada@no-such-shop.com" })).status, 400);
  assert.equal(all("supportChats").length, 0);
  assert.equal(emails.length, 0);
});

test("the waiting message is honest about opening hours (Lagos time)", () => {
  assert.doesNotMatch(waitingText(at("2027-01-04T07:00:00Z")), /closed/); // Monday 8am.
  assert.match(waitingText(at("2027-01-04T06:59:00Z")), /closed right now and open again today at 8am/);
  assert.match(waitingText(at("2027-01-04T15:00:00Z")), /tomorrow at 8am/); // Monday 4pm.
  assert.equal(nextOpening(at("2027-01-04T23:30:00Z")), "today at 8am"); // Already Tuesday in Lagos.
  assert.equal(nextOpening(at("2027-01-09T16:00:00Z")), "on Monday at 8am"); // Saturday evening.
  assert.equal(nextOpening(at("2027-01-10T05:00:00Z")), "tomorrow at 8am"); // Early Sunday.
  assert.equal(nextOpening(at("2027-01-10T12:00:00Z")), "tomorrow at 8am"); // Sunday.
});

test("unanswered chats stay 7 days and answered ones 24 hours", async () => {
  const open = async () => (await startCustomerChat(guest)).chatId;
  const [waiting, waitingOld, joined, closed, fresh] = [await open(), await open(), await open(), await open(), await open()];
  const left = await startCustomerChat(guest);
  await endCustomerChat(left.chatId, left.token);
  await joinChat(joined, "admin1");
  await closeChatAsAdmin(closed);
  age(waiting, 6 * 24);
  age(waitingOld, 7 * 24 + 1);
  age(joined, 25);
  age(closed, 26);
  age(left.chatId, 27);

  const kept = [fresh, left.chatId, waiting];
  assert.deepEqual((await listOpenChats()).map((chat) => chat.id), kept);
  assert.equal(await deleteExpiredChats(), 3);
  assert.deepEqual(all("supportChats").sort(), [...kept].sort());
  assert.equal(all(`supportChats/${joined}/messages`).length, 0);
  assert.ok((await pollCustomerChat(left.chatId, left.token)).messages.length > 0);
});

test("expired chats behind a full page of kept ones are still removed", async () => {
  const ids: string[] = [];
  for (let i = 0; i < 60; i += 1) ids.push((await startCustomerChat(guest)).chatId);
  ids.forEach((id, i) => age(id, 100 - i));
  const last = ids[59];
  seed("supportChats", last, { ...read("supportChats", last), adminUid: "admin1" });
  assert.equal(await deleteExpiredChats(), 1);
  assert.equal(all("supportChats").includes(last), false);
});

test("deleting a chat also removes the saved copy of its email", async () => {
  fakeInternet(() => ({}));
  const { chatId } = await (await ask({ name: "Ada Obi", email: "ada@example.com", message: "Hello" })).json();
  assert.equal(all("notifications").length, 1);
  await deleteChatAsAdmin(chatId);
  assert.equal(all("notifications").length, 0);
});

test("the assistant gives the right answer", () => {
  const expected: Record<string, string> = {
    "Can I pay on delivery?": "pay-on-delivery",
    "do you do cash on delivery": "pay-on-delivery",
    "can i pay when i receive it": "pay-on-delivery",
    "Is this site safe?": "safety",
    "are you people scammers": "safety",
    "what is your email address": "contact",
    "what is the last price": "prices",
    "can you reduce the price": "prices",
    "how far": "greeting",
    "how far my order": "track-order",
    "how far do you deliver": "delivery",
    "how much is delivery to Kano": "delivery-fee",
    "what is the delivery price": "delivery-fee",
    "do you deliver to my state?": "delivery",
    "how do i pay": "payment",
    "my payment failed": "payment-problem",
    "i have paid and i have not seen any order": "payment-problem",
    "do you have any discount": "offers",
    "where is my order?": "track-order",
    "how do refunds work?": "refund",
    "how do i return an item?": "return-exchange",
    "what are your opening hours?": "hours",
    "i want to become a seller": "sellers",
    "i want to talk to a human": "human",
    "stop emails": "unsubscribe",
    "i need help": "help",
    "i want to report a seller": "complaint",
    "can i speak to the manager": "human",
    "i was debited twice": "payment-problem",
    "i was debited but no order": "payment-problem",
    "i don pay but i no see order": "payment-problem",
    "i did not get my receipt": "receipt",
    "my order says delivered but i have not seen it": "not-received",
    "my goods never reach": "not-received",
    "my refund has not come": "refund",
    "where my goods": "track-order",
    "who pays for return delivery": "return-exchange",
    "how many days to return": "return-exchange",
    "the shoe does not fit me": "return-exchange",
    "the cloth is torn": "return-exchange",
    "do you deliver to ghana": "outside-nigeria",
    "do you deliver to the uk": "outside-nigeria",
    "do you deliver to kaduna": "delivery",
    "do you sell wigs": "not-sold",
    "do you sell ankara": "categories",
    "is it original": "original",
    "are the bags original": "original",
    "is this real or fake": "original",
    "what material is it": "item-details",
    "is it new or okrika": "new-items",
    "is it fairly used": "new-items",
    "are the clothes new": "new-items",
    "the website is not working": "site-problem",
    "do you have instagram": "social",
    "how do i become a rider": "sellers",
    "how do i change my email": "account",
    "can i order more than one": "cart-checkout",
  };
  for (const [question, intent] of Object.entries(expected)) assert.equal(answerQuestion(question).intent, intent, question);
});

test("the assistant never links to the business or admin pages", () => {
  const { links, text } = answerQuestion("i want to become a seller");
  assert.ok(links.some((link) => link.href === "/about#partners"));
  assert.ok([...links.map((link) => link.href), text].every((value) => !/\/(sell|business|admin|partner)\b/.test(value)));
});

test("questions about paying someone directly, or sharing a code, get a warning and a person", () => {
  const warnings: Record<string, string[]> = {
    "private-code": ["the rider is asking for a code", "should i tell the rider my code", "they are asking me for otp", "what code do i give the rider"],
    "pay-seller": [
      "seller asked me to pay to his account",
      "seller gave me his account number",
      "rider want me to pay him",
      "the rider collected money from me",
      "can the seller collect cash from me",
      "should i transfer to the seller",
    ],
  };
  for (const [intent, questions] of Object.entries(warnings))
    for (const question of questions) {
      const answer = answerQuestion(question);
      assert.equal(answer.intent, intent, question);
      assert.match(answer.text, /^Never|^Please don't/);
      assert.equal(answer.handoff, true);
    }
});

test("a weak guess offers a person, and small talk does not", () => {
  assert.equal(answerQuestion("is the blue one nice").handoff, true);
  assert.equal(answerQuestion("hello").handoff, false);
  assert.equal(answerQuestion("where is my order?").handoff, false);
});
