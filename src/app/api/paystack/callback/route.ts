import { NextResponse } from "next/server";
import { getOrder, markOrderPaid, releaseUnpaidOrder } from "@/lib/checkout/payments";
import { SITE_URL } from "@/lib/constants/site";
import { isStillPaying, verifyTransaction } from "@/lib/paystack/client";
import { amountDueKobo } from "@/lib/wallet/split";

export const dynamic = "force-dynamic";

function redirectTo(path: string): NextResponse {
  return NextResponse.redirect(`${SITE_URL}${path}`, 303);
}

/**
 * Paystack sends the buyer here after payment. The payment is confirmed by asking
 * Paystack directly, and the amount is checked against the stored order total.
 */
export async function GET(request: Request) {
  const reference = new URL(request.url).searchParams.get("reference") ?? "";
  const orderId = reference.toLowerCase();

  try {
    const order = orderId ? await getOrder(orderId) : null;
    if (!order) return redirectTo("/checkout?paystack=invalid");

    if (order.paymentStatus === "paid") {
      return redirectTo(`/checkout/payment-complete?code=${encodeURIComponent(order.orderCode)}`);
    }

    const transaction = await verifyTransaction(reference);
    const verified =
      transaction.status === "success" &&
      transaction.amount === amountDueKobo(order) &&
      transaction.currency === "NGN";

    if (!verified) {
      // Bank transfers and some cards take a while. Paystack's webhook finishes the order when the money arrives.
      if (isStillPaying(transaction.status)) {
        return redirectTo(`/checkout/payment-complete?code=${encodeURIComponent(order.orderCode)}&status=processing`);
      }
      if (transaction.status !== "success") {
        await releaseUnpaidOrder(order.id, `Paystack payment ${transaction.status}.`);
      }
      return redirectTo(`/checkout/payment-complete?code=${encodeURIComponent(order.orderCode)}&status=failed`);
    }

    const paid = await markOrderPaid(order.id, reference);
    if (paid.paymentStatus !== "paid") {
      return redirectTo(`/checkout/payment-complete?code=${encodeURIComponent(order.orderCode)}&status=refund`);
    }
    return redirectTo(`/checkout/payment-complete?code=${encodeURIComponent(order.orderCode)}`);
  } catch (error) {
    console.error("[paystack-callback]", error);
    return redirectTo("/checkout?paystack=error");
  }
}
