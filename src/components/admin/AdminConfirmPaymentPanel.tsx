"use client";

import { Clock, Wallet } from "lucide-react";
import { DashEmpty, DashStat } from "@/components/ui/dashboard-cards";
import { Stagger, StaggerItem } from "@/components/ui/motion";
import { useMemo } from "react";
import { useAdminStore } from "@/lib/store/admin-store";
import { formatNaira } from "@/lib/utils/currency";
import type { Order } from "@/types/store";

/** Orders still waiting for money to arrive: Paystack not yet paid, or a bank transfer not yet confirmed. */
export function isAwaitingPayment(order: Order): boolean {
  return order.paymentStatus === "pending" || order.paymentStatus === "awaiting_transfer";
}

const METHOD_LABEL: Record<Order["paymentMethod"], string> = {
  paystack: "Paystack",
  bank_transfer: "Bank transfer",
  pay_on_pickup: "Pay on pickup",
  pay_on_delivery: "Pay on delivery",
};

/** Lists every order awaiting payment, so the admin can confirm each one once the money has arrived. */
export function AdminConfirmPaymentPanel({ orders }: { orders: Order[] }) {
  const updatePaymentStatus = useAdminStore((state) => state.updatePaymentStatus);

  const awaiting = useMemo(
    () => orders.filter(isAwaitingPayment).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [orders],
  );

  const totalKobo = awaiting.reduce((sum, o) => sum + o.totalKobo, 0);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-sans text-xl font-extrabold text-[#111111]">Confirm Payment</h2>
        <p className="mt-1 text-xs text-[#6E6A63]">
          Orders waiting for payment. Confirm each one once the money has arrived. Oldest first.
        </p>
      </div>

      <Stagger className="grid sm:grid-cols-2 gap-3">
        <StaggerItem className="h-full">
          <DashStat label="Waiting for payment" value={awaiting.length} hint="Orders to check" icon={Clock} tone="amber" />
        </StaggerItem>
        <StaggerItem className="h-full">
          <DashStat label="Money expected" value={totalKobo} hint="Total of these orders" icon={Wallet} tone="green" format={formatNaira} />
        </StaggerItem>
      </Stagger>

      {awaiting.length === 0 ? (
        <DashEmpty text="No orders are waiting for payment." />
      ) : (
        <ul className="divide-y divide-[#ECE8E1] overflow-hidden rounded-2xl border border-[#ECE8E1] bg-white">
          {awaiting.map((order) => (
            <li key={order.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-[#111111]">
                  <span className="font-mono">{order.orderCode}</span> · {order.customer.fullName}
                </p>
                <p className="mt-0.5 text-[11px] text-[#6E6A63]">
                  {METHOD_LABEL[order.paymentMethod]} · {new Date(order.createdAt).toLocaleString("en-NG")} ·{" "}
                  {order.customer.phone}
                </p>
              </div>
              <span className="text-sm font-bold text-[#111111]">{formatNaira(order.totalKobo)}</span>
              <button
                type="button"
                onClick={() => updatePaymentStatus(order.id, "paid")}
                className="rounded-full bg-brand px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-hover"
              >
                Confirm payment
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
