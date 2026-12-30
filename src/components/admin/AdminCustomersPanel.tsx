"use client";

import { useMemo } from "react";
import { Users } from "lucide-react";
import { Card, Empty, PageHead } from "@/components/partner/workspace";
import { DashLoading } from "@/components/ui/motion";
import { formatNaira } from "@/lib/utils/currency";
import type { Order } from "@/types/store";

interface CustomerRow {
  name: string;
  phone: string;
  ordersCount: number;
  totalSpentKobo: number;
}

/** Everyone who has ordered, one row per phone number. */
export function AdminCustomersPanel({ orders, loaded }: { orders: Order[]; loaded: boolean }) {
  const customers = useMemo(() => {
    const byPhone = new Map<string, CustomerRow>();
    for (const order of orders) {
      const { phone, fullName } = order.customer;
      const row = byPhone.get(phone) ?? { name: fullName, phone, ordersCount: 0, totalSpentKobo: 0 };
      row.ordersCount += 1;
      row.totalSpentKobo += order.totalKobo;
      byPhone.set(phone, row);
    }
    return [...byPhone.values()];
  }, [orders]);

  return (
    <div className="space-y-6">
      <PageHead title="Customers" subtitle="Everyone who has ordered online or for pickup." />
      {!loaded ? (
        <DashLoading label="Loading customers" />
      ) : (
        <Card title="All customers" count={customers.length}>
          {customers.length === 0 ? (
            <Empty icon={Users} title="No customers yet" text="People appear here after their first order." />
          ) : (
            <ul className="divide-y divide-[#F0EDE7]">
              {customers.map((customer) => (
                <li key={customer.phone} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EFF6F2] text-sm font-bold text-[#0B5A40]">
                    {customer.name.trim().charAt(0).toUpperCase() || "?"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{customer.name}</span>
                    <span className="block truncate text-sm text-[#6E6A63]">{customer.phone}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-sm font-bold tabular-nums">{formatNaira(customer.totalSpentKobo)}</span>
                    <span className="block text-xs text-[#6E6A63]">
                      {customer.ordersCount} {customer.ordersCount === 1 ? "order" : "orders"}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}
