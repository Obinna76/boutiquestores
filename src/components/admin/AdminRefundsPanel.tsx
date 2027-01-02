"use client";

import { useEffect, useMemo, useState } from "react";
import { runWithFeedback } from "@/lib/store/feedback-store";
import { fetchAdminSellers, setAdminRefundAction } from "@/lib/sellers/client";
import { formatNaira } from "@/lib/utils/currency";
import type { Order, OrderRefund, Seller } from "@/types/store";

const STATUS_LABEL: Record<OrderRefund["status"], string> = {
  awaiting_bank_details: "Waiting for customer bank details",
  pending_admin_approval: "Needs your approval",
  approved: "Approved: send money, then mark refunded",
  refunded: "Refunded",
  rejected: "Rejected",
};

const STATUS_CLASS: Record<OrderRefund["status"], string> = {
  awaiting_bank_details: "bg-[#DDEBFB] text-[#184F90]",
  pending_admin_approval: "bg-amber-100 text-amber-900",
  approved: "bg-amber-100 text-amber-900",
  refunded: "bg-emerald-100 text-emerald-800",
  rejected: "bg-rose-100 text-rose-800",
};

interface RefundRow {
  order: Order;
  refund: OrderRefund;
}

/** Refunds for cancelled seller items. The admin sends the money by hand, then marks it here. */
export function AdminRefundsPanel({ orders }: { orders: Order[] }) {
  const [sellers, setSellers] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchAdminSellers()
      .then((list: Seller[]) => setSellers(Object.fromEntries(list.map((s) => [s.id, s.businessName]))))
      .catch(() => setSellers({}));
  }, []);

  const rows = useMemo<RefundRow[]>(() => {
    const all = orders.flatMap((order) => (order.refunds ?? []).map((refund) => ({ order, refund })));
    const open = all.filter((r) => r.refund.status !== "refunded" && r.refund.status !== "rejected");
    return (open.length > 0 ? open : all).sort((a, b) => b.refund.createdAt.localeCompare(a.refund.createdAt));
  }, [orders]);

  async function act(row: RefundRow, action: "approve" | "reject" | "mark_refunded") {
    setBusyId(row.refund.id);
    setError(null);
    const message = action === "approve" ? "Refund approved." : action === "reject" ? "Refund rejected." : "Marked as refunded.";
    await runWithFeedback({ processing: "Processing…", success: "Done", message }, () => setAdminRefundAction(row.order.id, row.refund.id, action));
    setBusyId(null);
  }

  if (rows.length === 0) return null;

  return (
    <div className="space-y-3 rounded-2xl border border-[#F5E0AE] bg-[#FFF9EA] p-5">
      <h3 className="font-sans text-sm font-bold text-[#111111]">Refunds for late deliveries</h3>
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {rows.map(({ order, refund }) => (
        <div key={refund.id} className="flex flex-col gap-3 rounded-xl border border-[#E9E5DC] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1 text-sm text-[#4D4942]">
            <p className="font-semibold text-[#111111]">
              {formatNaira(refund.amountKobo)} · order {order.orderCode} · {refund.sellerId === "" ? "Paid after cancellation" : (sellers[refund.sellerId] ?? "Seller")}
            </p>
            <p className={`w-fit rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_CLASS[refund.status]}`}>{STATUS_LABEL[refund.status]}</p>
            {refund.customerBank && (
              <p>
                Pay to: {refund.customerBank.accountName} · {refund.customerBank.bankName} ·{" "}
                {refund.customerBank.accountNumber}
              </p>
            )}
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            {refund.status === "pending_admin_approval" && (
              <>
                <button
                  type="button"
                  disabled={busyId === refund.id}
                  onClick={() => act({ order, refund }, "approve")}
                  className="inline-flex items-center justify-center rounded-full bg-brand px-4 h-10 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
                >
                  Approve
                </button>
                <button
                  type="button"
                  disabled={busyId === refund.id}
                  onClick={() => act({ order, refund }, "reject")}
                  className="inline-flex items-center justify-center rounded-full border border-red-200 px-4 h-10 text-sm font-semibold text-red-700 disabled:opacity-60"
                >
                  Reject
                </button>
              </>
            )}
            {refund.status === "approved" && (
              <button
                type="button"
                disabled={busyId === refund.id}
                onClick={() => act({ order, refund }, "mark_refunded")}
                className="inline-flex items-center justify-center rounded-full bg-brand px-4 h-10 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
              >
                Mark as refunded
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
