"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AlertTriangle, ChevronRight, Clock, PackageCheck } from "lucide-react";
import { DashStat } from "@/components/ui/dashboard-cards";
import { Stagger, StaggerItem } from "@/components/ui/motion";
import { stateName } from "@/lib/constants/nigeria-states";
import { STUCK_AFTER_DAYS, findStuckOrders, type StuckReason } from "@/lib/tracking/stuck-orders";
import type { Order } from "@/types/store";

const REASON_LABEL: Record<StuckReason, string> = {
  not_marked_delivered: "Handed over, not marked Delivered",
  on_the_way_too_long: "On the way too long",
};

const REASON_HINT: Record<StuckReason, string> = {
  not_marked_delivered: "Sellers are done, so the 3-day payout countdown has not started. Mark it Delivered once the buyer has it.",
  on_the_way_too_long: "No update for a while. Check with the rider or transport, then update the order.",
};

/** Paid orders that have stopped moving for too long. Opens each order to update it. */
export function AdminStuckOrdersPanel({ orders }: { orders: Order[] }) {
  const [now] = useState(() => Date.now());
  const [query, setQuery] = useState("");
  const stuck = useMemo(() => findStuckOrders(orders, now), [orders, now]);

  const visible = stuck.filter((s) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return [s.order.orderCode, s.order.customer?.fullName, stateName(s.order.deliveryState)]
      .some((v) => (v ?? "").toLowerCase().includes(q));
  });

  const notMarked = stuck.filter((s) => s.reason === "not_marked_delivered").length;
  const onTheWay = stuck.length - notMarked;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-sans text-xl font-extrabold text-[#111111]">Stuck orders</h2>
        <p className="mt-1 text-xs text-[#6E6A63]">
          Paid orders with no progress for {STUCK_AFTER_DAYS} or more days. Open an order to update it.
        </p>
      </div>

      <Stagger className="grid grid-cols-3 gap-3">
        <StaggerItem className="h-full">
          <DashStat label="Stuck" value={stuck.length} hint={`${STUCK_AFTER_DAYS}+ days`} icon={AlertTriangle} tone="violet" compact />
        </StaggerItem>
        <StaggerItem className="h-full">
          <DashStat label="Not marked Delivered" value={notMarked} hint="Sellers done" icon={PackageCheck} tone="amber" compact />
        </StaggerItem>
        <StaggerItem className="h-full">
          <DashStat label="On the way" value={onTheWay} hint="No update" icon={Clock} tone="blue" compact />
        </StaggerItem>
      </Stagger>

      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search order code, buyer or state"
        aria-label="Search stuck orders"
        className="h-10 w-full max-w-xs rounded-xl border border-[#DED9D0] bg-white px-3.5 text-sm text-[#111111] focus:border-[#0F7A56] focus:outline-none"
      />

      <div className="divide-y divide-[#ECE8E1] rounded-2xl border border-[#ECE8E1] bg-white">
        {visible.map((item) => (
          <Link
            key={item.order.id}
            href={`/admin/orders/${item.order.id}`}
            className="flex items-center gap-3 px-4 py-3 transition hover:bg-[#EFFAF5]"
          >
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#111111]">
                {item.order.orderCode} <span className="font-normal text-[#6E6A63]">· {item.order.customer?.fullName || "Customer"}</span>
              </p>
              <p className="mt-0.5 text-xs text-[#6E6A63]">
                {stateName(item.order.deliveryState)} · {REASON_LABEL[item.reason]}
              </p>
              <p className="mt-0.5 text-[11px] text-[#6E6A63]">{REASON_HINT[item.reason]}</p>
            </div>
            <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700">{item.days} days</span>
            <ChevronRight className="h-4 w-4 shrink-0 text-[#6E6A63]" />
          </Link>
        ))}
        {visible.length === 0 && (
          <p className="px-4 py-6 text-center text-sm text-[#6E6A63]">
            {stuck.length === 0 ? "No stuck orders. Everything is moving." : "No order matches your search."}
          </p>
        )}
      </div>
    </div>
  );
}
