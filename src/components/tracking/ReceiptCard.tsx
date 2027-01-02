"use client";

import { useState } from "react";
import { PackageCheck } from "lucide-react";
import { runWithFeedback } from "@/lib/store/feedback-store";
import { BuyerCodeField } from "@/components/tracking/BuyerCodeField";
import { BuyerCodeNeeded, confirmOrderReceived } from "@/lib/tracking/order-lookup";
import type { Order } from "@/types/store";

/** Customer can confirm once the order is out for delivery or delivered, and payment is in. */
export function canConfirmReceipt(order: Order): boolean {
  return (
    !order.completedAt &&
    order.paymentStatus === "paid" &&
    (order.trackingStatus === "out_for_delivery" || order.trackingStatus === "delivered")
  );
}

/** Asks the customer to confirm the order arrived. */
export function ReceiptCard({ order, onConfirmed }: { order: Order; onConfirmed: (completedAt: string) => void }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [askCode, setAskCode] = useState(false);
  const [code, setCode] = useState("");

  async function handleConfirm() {
    setConfirming(true);
    setError(null);
    const worked = await runWithFeedback(
      {
        processing: "Processing…",
        success: "Done",
        message: "Thank you for confirming your order arrived.",
        // The first time, the code box says what is needed, so no error is shown.
        ignore: (err) => {
          if (!(err instanceof BuyerCodeNeeded)) return false;
          setAskCode(true);
          return !askCode;
        },
      },
      async () => onConfirmed(await confirmOrderReceived(order.orderCode, order.customer.phone, code || undefined)),
    );
    if (!worked) setConfirming(false);
  }

  return (
    <section className="rounded-2xl border border-[#CBE9DD] bg-[#EFFAF5] p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-lime">
            <PackageCheck className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 className="font-sans text-base font-bold text-[#111111]">Did you receive everything?</h2>
            <p className="mt-0.5 text-sm text-[#4D4942]">
              Confirm only after you have checked your items. Orders close automatically 3 days after delivery.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleConfirm}
          disabled={confirming || (askCode && !code.trim())}
          className="h-12 shrink-0 rounded-full bg-brand px-6 text-sm font-semibold text-white transition hover:bg-brand-hover active:scale-[0.98] disabled:opacity-60"
        >
          {confirming ? "Confirming…" : "I received my order"}
        </button>
      </div>
      {askCode && (
        <div className="mt-4">
          <BuyerCodeField orderCode={order.orderCode} phone={order.customer.phone} value={code} onChange={setCode} />
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}
