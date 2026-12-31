import { NextResponse } from "next/server";
import { getOrder, markOrderPaid } from "@/lib/checkout/payments";
import { alertAdmin } from "@/lib/notifications/admin-alert";
import { isValidWebhookSignature, verifyTransaction } from "@/lib/paystack/client";
import { settlePayoutByReference } from "@/lib/payouts/payouts";
import { amountDueKobo } from "@/lib/wallet/split";

export const dynamic = "force-dynamic";

/**
 * Paystack webhook: a backup for payments that succeed after the buyer has left
 * the page. Requests must carry a valid signature from Paystack.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  if (!isValidWebhookSignature(rawBody, request.headers.get("x-paystack-signature"))) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  const event = JSON.parse(rawBody) as { event?: string; data?: { reference?: string } };
  if (event.event === "transfer.success" || event.event === "transfer.failed" || event.event === "transfer.reversed") {
    if (!event.data?.reference) return NextResponse.json({ received: true });
    try {
      // Settles from Paystack's own record of the transfer, not from the event body alone.
      await settlePayoutByReference(event.data.reference);
      return NextResponse.json({ received: true });
    } catch (error) {
      console.error("[paystack-webhook-transfer]", error);
      return NextResponse.json({ error: "Processing failed." }, { status: 500 });
    }
  }

  if (event.event !== "charge.success" || !event.data?.reference) {
    return NextResponse.json({ received: true });
  }

  try {
    const reference = event.data.reference;
    const order = await getOrder(reference.toLowerCase());
    if (!order) {
      await alertAdmin(`no-order:${reference}`, "A payment has no order", [
        `Paystack received a payment with reference ${reference}, but there is no such order. It may have been deleted while the buyer was paying.`,
        "Find it in your Paystack dashboard, then refund the buyer or place the order for them.",
      ]);
      return NextResponse.json({ received: true });
    }

    // Confirm with Paystack before marking paid, and check the amount.
    const transaction = await verifyTransaction(reference);
    if (
      transaction.status === "success" &&
      transaction.amount === amountDueKobo(order) &&
      transaction.currency === "NGN"
    ) {
      await markOrderPaid(order.id, reference);
    } else if (transaction.status === "success") {
      await alertAdmin(`wrong-amount:${reference}`, `Order ${order.orderCode} was paid with a different amount`, [
        `Paystack received ${transaction.currency} ${transaction.amount / 100}, but the order needs NGN ${amountDueKobo(order) / 100}.`,
        "The order is not marked as paid. Check it in your Paystack dashboard.",
      ]);
    }
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("[paystack-webhook]", error);
    return NextResponse.json({ error: "Processing failed." }, { status: 500 });
  }
}
