"use client";

import Link from "next/link";
import { useEffect } from "react";
import { AlertTriangle, ArrowRight, Check } from "lucide-react";
import { DashMotion, FadeSection } from "@/components/ui/motion";
import { useCartStore } from "@/lib/store/cart-store";

interface PaymentCompleteClientProps {
  orderCode: string;
  failed: boolean;
  /** The payment came in after the order was cancelled and could not be brought back. */
  refundDue?: boolean;
  /** Paystack has not finished with the payment yet. The order is kept. */
  processing?: boolean;
}

/** Shown after Paystack sends the buyer back. The cart is cleared only on success. */
export function PaymentCompleteClient({ orderCode, failed, refundDue = false, processing = false }: PaymentCompleteClientProps) {
  const clearCart = useCartStore((state) => state.clearCart);

  useEffect(() => {
    if (orderCode && !failed && !refundDue) clearCart();
  }, [orderCode, failed, refundDue, clearCart]);

  const success = Boolean(orderCode) && !failed && !refundDue && !processing;
  const kept = success || processing;

  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col justify-center px-4 py-10 sm:py-16">
      <DashMotion>
        <FadeSection>
          <div className="overflow-hidden rounded-3xl border border-[#ECE8E1] bg-white text-center">
            <div className={`px-6 py-8 ${success ? "bg-brand text-white" : "bg-[#FFF9EA] text-[#111111]"}`}>
              <span
                className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${
                  success ? "bg-lime text-brand" : "bg-[#F5E0AE] text-[#7A4B00]"
                }`}
              >
                {success ? (
                  <Check className="h-8 w-8" strokeWidth={3} aria-hidden />
                ) : (
                  <AlertTriangle className="h-8 w-8" aria-hidden />
                )}
              </span>
              <h1 className="mt-4 font-sans text-2xl font-extrabold tracking-tight sm:text-3xl">
                {success ? "Payment received" : processing ? "Your payment is being checked" : refundDue ? "We owe you a refund" : "Payment not completed"}
              </h1>
              <p className={`mx-auto mt-2 max-w-sm text-sm ${success ? "text-white/80" : "text-[#5D5952]"}`}>
                {success
                  ? "Thank you. Keep your order code with your phone number to track your order."
                  : processing
                  ? "Your order is saved. It is confirmed as soon as your bank finishes the payment. Please do not pay again."
                  : refundDue
                  ? `Your payment arrived after order ${orderCode} was cancelled, and the items are no longer available. Track the order to add your bank account for a full refund.`
                  : "Your payment was not completed and the items were released back to stock. You can try again from checkout."}
              </p>
            </div>

            <div className="space-y-5 p-6">
              {kept && orderCode && (
                <div className="rounded-2xl bg-[#EFFAF5] px-4 py-4">
                  <p className="text-xs font-semibold text-[#0B5A40]">Your order code</p>
                  <p className="mt-1 font-mono text-2xl font-bold break-all text-[#111111]">{orderCode}</p>
                </div>
              )}
              <div className="flex flex-col justify-center gap-3 sm:flex-row">
                <Link
                  href={kept || refundDue ? (orderCode ? `/orders/${encodeURIComponent(orderCode.toLowerCase())}` : "/track") : "/checkout"}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-white transition hover:bg-brand-hover"
                >
                  {kept ? "Track my order" : refundDue ? "Get my refund" : "Back to checkout"}
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
                <Link
                  href="/shop"
                  className="inline-flex h-12 items-center justify-center rounded-full border border-[#DED9D0] px-6 text-sm font-semibold text-[#111111] transition hover:border-[#0F7A56] hover:bg-[#EFFAF5]"
                >
                  Continue shopping
                </Link>
              </div>
            </div>
          </div>
        </FadeSection>
      </DashMotion>
    </main>
  );
}
