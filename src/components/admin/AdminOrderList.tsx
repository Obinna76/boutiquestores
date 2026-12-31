"use client";

import { adminPath } from "@/lib/utils/admin-path";
import Image from "next/image";
import Link from "next/link";
import { ChevronRight, Trash2 } from "lucide-react";
import { OrderStatusPill } from "@/components/ui/OrderStatusPill";
import { formatWhen } from "@/components/partner/workspace";
import { formatNaira } from "@/lib/utils/currency";
import type { Order, PaymentMethod } from "@/types/store";

const METHOD: Record<PaymentMethod, string> = {
  paystack: "Paystack",
  bank_transfer: "Transfer",
  pay_on_delivery: "Pay on delivery",
  pay_on_pickup: "Pay on pickup",
};

function fulfilment(order: Order): string {
  if (order.fulfillmentType === "pickup") return "Store pickup";
  return order.deliveryZone === "interstate" ? "Interstate" : "Delivery";
}

/** Orders as rows. Each row opens that order. With `onDelete`, a delete button sits beside it. */
export function AdminOrderList({ orders, onDelete }: { orders: Order[]; onDelete?: (order: Order) => void }) {
  return (
    <ul className="-mx-2 divide-y divide-[#F0EDE7]">
      {orders.map((order) => {
        const [first] = order.items;
        const more = order.items.length - 1;
        return (
          <li key={order.id} className="flex items-center">
            <Link
              href={adminPath(`/orders/${encodeURIComponent(order.id)}`)}
              className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-[#FAF8F5] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
            >
              <span className="relative h-14 w-12 shrink-0 overflow-hidden rounded-lg bg-[#EFEDE8]">
                {first?.imageUrl && <Image src={first.imageUrl} alt="" fill sizes="48px" className="object-cover" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-sm font-semibold text-[#111111]">{order.customer.fullName}</span>
                  <span className="shrink-0 text-sm font-bold text-[#111111] tabular-nums sm:hidden">{formatNaira(order.totalKobo)}</span>
                </span>
                <span className="mt-0.5 block truncate text-sm text-[#5D5952]">
                  {first?.name ?? "Order"}
                  {more > 0 && ` +${more} more`}
                </span>
                <span className="mt-0.5 block truncate text-xs text-[#6E6A63]">
                  {order.orderCode} · {formatWhen(order.createdAt)}
                </span>
                <span className="mt-2 flex flex-wrap items-center gap-2 sm:hidden">
                  <OrderStatusPill order={order} />
                  <span className="text-xs text-[#6E6A63]">{fulfilment(order)}</span>
                </span>
              </span>
              <span className="hidden shrink-0 items-center gap-4 sm:flex">
                <OrderStatusPill order={order} />
                <span className="w-28 text-right">
                  <span className="block text-sm font-bold text-[#111111] tabular-nums">{formatNaira(order.totalKobo)}</span>
                  <span className="block text-xs text-[#6E6A63]">{order.fulfillmentType === "pickup" ? fulfilment(order) : METHOD[order.paymentMethod]}</span>
                </span>
                <ChevronRight className="h-4 w-4 text-[#9E9990]" aria-hidden />
              </span>
            </Link>
            {onDelete && (
              <button
                type="button"
                onClick={() => onDelete(order)}
                aria-label={`Delete order ${order.orderCode}`}
                title="Delete order"
                className="ml-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#8A857C] transition hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-2 focus-visible:outline-rose-700"
              >
                <Trash2 className="h-4 w-4" aria-hidden />
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
