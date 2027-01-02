"use client";

import { runWithFeedback } from "@/lib/store/feedback-store";
import { adminPath } from "@/lib/utils/admin-path";
import Link from "next/link";
import { Clock, Wallet } from "lucide-react";
import { Card, Empty, PageHead, formatWhen, primaryButton, secondaryButton } from "@/components/partner/workspace";
import { DashStat } from "@/components/ui/dashboard-cards";
import { Stagger, StaggerItem } from "@/components/ui/motion";
import { useMemo } from "react";
import { isAwaitingPayment } from "@/components/admin/admin-counts";
import { useAdminStore } from "@/lib/store/admin-store";
import { formatNaira } from "@/lib/utils/currency";
import type { Order } from "@/types/store";

const METHOD_LABEL: Record<Order["paymentMethod"], string> = {
  paystack: "Paystack",
  bank_transfer: "Bank transfer",
  pay_on_pickup: "Pay on pickup",
  pay_on_delivery: "Pay on delivery",
};

/** Lists every order awaiting payment, so the admin can confirm each one once the money has arrived. */
export function AdminConfirmPaymentPanel({ orders }: { orders: Order[] }) {
  const updatePaymentStatus = useAdminStore((state) => state.updatePaymentStatus);
  const pushTrackingCheckpoint = useAdminStore((state) => state.pushTrackingCheckpoint);

  function cancel(order: Order) {
    if (!window.confirm(`Cancel order ${order.orderCode}? Its items go back on sale. Do this only if the money has not arrived.`)) return;
    void runWithFeedback({ processing: "Processing…", success: "Done", message: `Order ${order.orderCode} is cancelled.` }, () =>
      pushTrackingCheckpoint({ orderId: order.id, status: "cancelled", location: "9ja Boutique Stores", note: "Payment was not received." }),
    );
  }

  const awaiting = useMemo(
    () => orders.filter(isAwaitingPayment).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [orders],
  );

  const totalKobo = awaiting.reduce((sum, o) => sum + o.totalKobo, 0);

  return (
    <div className="space-y-5">
      <PageHead title="Confirm payment" subtitle="Orders waiting for payment. Confirm each one once the money has arrived. Bank transfers not confirmed within 7 days are cancelled. Oldest first." />

      <Stagger className="grid grid-cols-2 gap-3 sm:gap-4">
        <StaggerItem className="h-full">
          <DashStat label="Waiting for payment" value={awaiting.length} hint="Orders to check" icon={Clock} tone="attention" />
        </StaggerItem>
        <StaggerItem className="h-full">
          <DashStat label="Money expected" value={totalKobo} hint="Total of these orders" icon={Wallet} tone="plain" format={formatNaira} />
        </StaggerItem>
      </Stagger>

      {awaiting.length === 0 ? (
        <Card>
          <Empty icon={Wallet} title="All payments confirmed" text="Orders waiting for money appear here." />
        </Card>
      ) : (
        <ul className="divide-y divide-[#E9E5DC] overflow-hidden rounded-2xl border border-[#E9E5DC] bg-white shadow-[0_1px_2px_rgba(17,17,17,0.04)]">
          {awaiting.map((order) => (
            <li key={order.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-5 sm:px-5">
              <Link href={adminPath(`/orders/${encodeURIComponent(order.id)}`)} className="min-w-0 flex-1 rounded-lg focus-visible:outline-2 focus-visible:outline-brand">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-sm font-semibold text-[#111111]">{order.customer.fullName}</span>
                  <span className="shrink-0 text-base font-extrabold text-[#111111] tabular-nums">{formatNaira(order.totalKobo)}</span>
                </span>
                <span className="mt-0.5 block text-sm text-[#5D5952]">
                  {METHOD_LABEL[order.paymentMethod]} · {order.customer.phone}
                </span>
                <span className="mt-0.5 block text-xs text-[#6E6A63]">
                  {order.orderCode} · {formatWhen(order.createdAt)}
                </span>
              </Link>
              <div className="flex gap-2">
                {order.paymentMethod === "bank_transfer" && (
                  <button type="button" onClick={() => cancel(order)} className={`${secondaryButton} flex-1 sm:flex-none`}>
                    Cancel order
                  </button>
                )}
                <button type="button" onClick={() => void runWithFeedback({ processing: "Processing…", success: "Done", message: `Payment confirmed for ${order.orderCode}.` }, () => updatePaymentStatus(order.id, "paid"))} className={`${primaryButton} flex-1 sm:flex-none`}>
                  Confirm payment
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
