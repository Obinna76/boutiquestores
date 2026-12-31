import { seed } from "./fake-firebase";

export const HOUR = 60 * 60 * 1000;
export const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

export interface PaystackCall {
  path: string;
  method: string;
  body: Record<string, unknown>;
}
type Answer = { status?: number; data?: unknown; message?: string } | "offline";

/** Pretends to be Paystack and the email service. Returns the calls made and the emails sent. */
export function fakeInternet(paystack: (call: PaystackCall) => Answer) {
  process.env.PAYSTACK_SECRET_KEY = "sk_test";
  process.env.RESEND_API_KEY = "re_test";
  const calls: PaystackCall[] = [];
  const emails: { to: string[]; subject: string; text: string }[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
    const body = init.body ? JSON.parse(String(init.body)) : {};
    if (String(url).includes("resend.com")) {
      emails.push(body);
      return new Response("{}");
    }
    const call = { path: String(url).replace("https://api.paystack.co", ""), method: init.method ?? "GET", body };
    calls.push(call);
    const answer = paystack(call);
    if (answer === "offline") throw new Error("fetch failed");
    const status = answer.status ?? 200;
    return new Response(JSON.stringify({ status: status < 400, message: answer.message, data: answer.data }), { status });
  }) as typeof fetch;
  return { calls, emails };
}

/** A paid order for one seller (₦10,000 item, ₦1,000 delivery) and one product. Change any field with `over`. */
export function seedOrder(id: string, over: Record<string, unknown> = {}) {
  seed("sellers", "seller1", { businessName: "Ada", state: "enugu", commissionPercent: 10, email: "ada@example.com", bank: { recipientCode: "RCP_1" } });
  seed("orders", id, {
    orderCode: id.toUpperCase(),
    customer: { fullName: "Obi Eze", phone: "08031234567", email: "obi@example.com" },
    fulfillmentType: "delivery",
    deliveryState: "enugu",
    sameStateDelivery: true,
    items: [{ productId: "p1", sku: "red-m", quantity: 2, unitPriceKobo: 500_000, name: "Dress", sellerId: "seller1" }],
    subtotalKobo: 1_000_000,
    deliveryFeeKobo: 100_000,
    totalKobo: 1_100_000,
    paymentMethod: "paystack",
    paymentStatus: "paid",
    paidAt: ago(5 * HOUR),
    trackingStatus: "payment_confirmed",
    trackingHistory: [],
    currentLocation: "Enugu",
    sellerIds: ["seller1"],
    createdAt: ago(6 * HOUR),
    updatedAt: ago(5 * HOUR),
    ...over,
  });
}

export const seedProduct = (stock: number) =>
  seed("products", "p1", { name: "Dress", variants: [{ sku: "red-m", stock }], updatedAt: ago(HOUR) });
