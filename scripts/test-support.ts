/**
 * Checks the support assistant against sample questions. Run with:
 *   npx tsx scripts/test-support.ts
 * Add real customer questions to CASES as you find them. A wrong intent prints a FAIL line.
 */
import { answerQuestion } from "../src/lib/support/answer";

const CASES: Array<[string, string]> = [
  ["hi there", "greeting"],
  ["thank you so much", "thanks"],
  ["I want to talk to a real person", "human"],
  ["what time do you open", "hours"],
  ["are you open on Sunday?", "hours"],
  ["where is your store", "location"],
  ["do you have a branch in Enugu", "location"],
  ["what is your phone number", "contact"],
  ["how can I whatsapp you", "contact"],
  ["where is my order", "track-order"],
  ["how do I track my order", "track-order"],
  ["can I see my order status", "track-order"],
  ["do you deliver to Abuja", "delivery"],
  ["how much is delivery to Kano", "delivery-fee"],
  ["my order has not arrived yet", "not-received"],
  ["I have not received my package", "not-received"],
  ["can I pick up in store", "pickup"],
  ["do you accept paystack", "payment"],
  ["my payment failed but I was charged", "payment"],
  ["I want to cancel my order", "cancel"],
  ["how do I get a refund", "refund"],
  ["where is my refund", "refund"],
  ["the shoe I got is the wrong size", "return-exchange"],
  ["the bag arrived damaged", "return-exchange"],
  ["can I return something I don't like", "return-exchange"],
  ["do you sell shoes", "categories"],
  ["do you have any discount codes", "offers"],
  ["I want to become a seller", "sellers"],
  ["how do I sign in", "account"],
  ["I forgot my password", "account"],
  ["how do I unsubscribe from emails", "unsubscribe"],
  ["what is the weather today", "fallback"],
  ["tell me a joke", "fallback"],
  ["how much is delivery from lagos to enugu", "delivery-fee"],
  ["how much is delivery to kano", "delivery-fee"],
  ["what is the delivery fee", "delivery-fee"],
  ["do you have a store in lagos", "location"],
  ["is this item in stock", "stock"],
  ["what size should I buy", "sizes-colours"],
  ["how do I save items I like", "likes"],
  ["how do I place an order", "cart-checkout"],
  ["can I change my delivery address", "order-change"],
  ["show me my past orders", "order-history"],
  ["who sells this product", "sold-by"],
  ["do I need to download an app", "app"],
  ["do you do custom tailoring", "custom-bulk"],
  ["I want to talk to a specialist", "human"],
];

let passed = 0;
for (const [question, expected] of CASES) {
  const { intent } = answerQuestion(question);
  const ok = intent === expected;
  if (ok) passed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${question.padEnd(40)} expected=${expected.padEnd(16)} got=${intent}`);
}
console.log(`\n${passed}/${CASES.length} passed`);
