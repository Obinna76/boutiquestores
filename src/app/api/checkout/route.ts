import { NextResponse } from "next/server";
import { z } from "zod";
import { CheckoutError, createOrder } from "@/lib/checkout/create-order";
import { markOrderPaid, releaseUnpaidOrder } from "@/lib/checkout/payments";
import { SITE_URL } from "@/lib/constants/site";
import { verifyUserRequest } from "@/lib/firebase/require-user";
import { initializeTransaction } from "@/lib/paystack/client";
import { amountDueKobo } from "@/lib/wallet/split";
import { alertAdmin } from "@/lib/notifications/admin-alert";
import { limitPerHour } from "@/lib/utils/rate-limit";
import { checkoutFormSchema } from "@/lib/validation/checkout";

export const dynamic = "force-dynamic";

/** Orders one network may place in an hour. Kept high, because many phone users can share one network address. */
const MAX_ORDERS_PER_HOUR = 20;

const checkoutRequestSchema = z.object({
  form: checkoutFormSchema,
  items: z
    .array(
      z.object({
        productId: z.string().min(1).max(200),
        sku: z.string().min(1).max(100),
        quantity: z.number().int().min(1).max(20),
      }),
    )
    .min(1)
    .max(50),
  /** Pay with referral wallet money first. Signed-in buyers only; the server decides the amount. */
  useWallet: z.boolean().optional(),
});

/**
 * Places an order. Prices and stock are checked on the server; the client's
 * totals are ignored. Card orders also return a Paystack payment link.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const parsed = checkoutRequestSchema.safeParse(body);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Please check your details.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const { blocked, reached } = await limitPerHour(request, "checkout", MAX_ORDERS_PER_HOUR);
  if (reached) {
    await alertAdmin("checkout-limit", "Many orders from one network", [
      `One network placed more than ${MAX_ORDERS_PER_HOUR} orders in an hour, so more orders from it are blocked for now.`,
      "Check your newest unpaid orders. Cancel any that look fake, so their items go back on sale.",
    ]);
  }
  if (blocked) return blocked;

  // Guests can still check out. A signed-in buyer's order is linked to their account.
  const hasToken = Boolean(request.headers.get("authorization"));
  const user = hasToken ? await verifyUserRequest(request, "customer") : null;

  try {
    const order = await createOrder({ ...parsed.data, userId: user?.ok ? user.uid : undefined });
    if (order.paymentMethod !== "paystack") {
      return NextResponse.json({ order }, { status: 201 });
    }
    // The wallet covered everything, so there is nothing to charge.
    if (amountDueKobo(order) === 0) {
      const paid = await markOrderPaid(order.id, `wallet_${order.id}`);
      return NextResponse.json({ order: paid }, { status: 201 });
    }

    try {
      const transaction = await initializeTransaction(order, SITE_URL);
      return NextResponse.json(
        { order, approveUrl: transaction.authorizationUrl },
        { status: 201 },
      );
    } catch (error) {
      // Paystack didn't start, so give the reserved stock back.
      console.error("[paystack-initialize]", error);
      await releaseUnpaidOrder(order.id, "Paystack could not start the payment.");
      return NextResponse.json(
        { error: "Card payment is unavailable right now. Please try again or choose bank transfer." },
        { status: 502 },
      );
    }
  } catch (error) {
    if (error instanceof CheckoutError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[checkout]", error);
    return NextResponse.json(
      { error: "Something went wrong placing your order. Please try again." },
      { status: 500 },
    );
  }
}
