"use client";

import Image from "next/image";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Pill } from "@/components/partner/workspace";
import { sellerOrderShortStatus } from "@/lib/sellers/order-view";
import type { SellerOrderView } from "@/lib/sellers/seller-orders";
import { formatNaira } from "@/lib/utils/currency";

/** Orders as rows. Each row opens that order. */
export function SellerOrderList({ orders }: { orders: SellerOrderView[] }) {
  return (
    <ul className="-mx-2 divide-y divide-[#F0EDE7]">
      {orders.map((order) => {
        const [first] = order.items;
        const status = sellerOrderShortStatus(order);
        const more = order.items.length - 1;
        return (
          <li key={order.id}>
            <Link
              href={`/sell/orders/${encodeURIComponent(order.id)}`}
              className="flex items-center gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-[#FAF8F5] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
            >
              <span className="relative h-14 w-12 shrink-0 overflow-hidden rounded-lg bg-[#EFEDE8]">
                {first?.imageUrl && <Image src={first.imageUrl} alt="" fill sizes="48px" className="object-cover" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-[#111111]">
                  {first?.name ?? "Order"}
                  {more > 0 && <span className="font-normal text-[#6E6A63]"> +{more} more</span>}
                </span>
                <span className="mt-0.5 block truncate text-xs text-[#6E6A63]">
                  {order.orderCode} · {new Date(order.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                </span>
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1.5 sm:flex-row-reverse sm:items-center sm:gap-4">
                <span className="text-sm font-bold text-[#111111] tabular-nums sm:w-24 sm:text-right">{formatNaira(order.itemsSubtotalKobo)}</span>
                <Pill tone={status.tone}>{status.label}</Pill>
              </span>
              <ChevronRight className="hidden h-4 w-4 shrink-0 text-[#9E9990] sm:block" aria-hidden />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
