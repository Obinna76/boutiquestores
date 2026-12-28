"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, ChevronRight, MapPin, ShoppingBag } from "lucide-react";
import { motion } from "motion/react";
import { TRACKING_STAGE_LABELS } from "@/lib/constants/store";
import { isOrderFinished, orderTone } from "@/lib/tracking/order-tone";
import { getActiveStepIndex, getTrackingStepsForOrder } from "@/lib/tracking/tracking-service";
import { formatNaira } from "@/lib/utils/currency";
import type { Order } from "@/types/store";

function statusBadge(order: Order): { label: string; className: string } {
  if (order.trackingStatus !== "cancelled" && order.paymentStatus === "failed") {
    return { label: "Payment failed", className: "bg-rose-100 text-rose-800" };
  }
  const tone = orderTone(order);
  if (tone === "waiting") return { label: "Waiting for payment", className: "bg-amber-100 text-amber-900" };
  const label = TRACKING_STAGE_LABELS[order.trackingStatus];
  if (tone === "failed") return { label, className: "bg-rose-100 text-rose-800" };
  if (isOrderFinished(order)) return { label, className: "bg-emerald-100 text-emerald-800" };
  return { label, className: "bg-[#DDEBFB] text-[#184F90]" };
}

function StatusPill({ order }: { order: Order }) {
  const badge = statusBadge(order);
  return <span className={`w-fit shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${badge.className}`}>{badge.label}</span>;
}

function itemSummary(order: Order): string {
  const first = order.items[0]?.name ?? "Order";
  return order.items.length > 1 ? `${first} +${order.items.length - 1} more` : first;
}

function Thumb({ order }: { order: Order }) {
  const item = order.items[0];
  return (
    <span className="relative flex h-14 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#EFFAF5] text-[#0F7A56]">
      {item?.imageUrl ? <Image src={item.imageUrl} alt="" fill sizes="48px" className="object-cover" /> : <ShoppingBag className="h-5 w-5" aria-hidden />}
    </span>
  );
}

/** The newest order still on its way, with every delivery step. */
export function CurrentOrderCard({ order }: { order: Order }) {
  const steps = getTrackingStepsForOrder(order.fulfillmentType);
  const current = getActiveStepIndex(order.fulfillmentType, order.trackingStatus);
  const half = 50 / steps.length;

  return (
    <section className="rounded-2xl border border-[#CBE9DD] bg-[#EFFAF5] p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Thumb order={order} />
          <div className="min-w-0">
            <h2 className="font-sans text-base font-bold text-[#111111]">Your current order</h2>
            <p className="truncate text-sm text-[#4D4942]">{itemSummary(order)}</p>
            <p className="font-mono text-xs text-[#5D5952]">{order.orderCode}</p>
          </div>
        </div>
        <StatusPill order={order} />
      </div>

      <div className="relative mt-6">
        <div aria-hidden className="absolute top-3.5 h-1 -translate-y-1/2 rounded-full bg-[#CBE9DD]" style={{ left: `${half}%`, right: `${half}%` }}>
          <motion.div
            className="h-full origin-left rounded-full bg-[#0F7A56]"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: current / (steps.length - 1) }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          />
        </div>
        <ol className="relative flex">
          {steps.map((step, i) => (
            <li key={step.key} aria-current={i === current ? "step" : undefined} className="flex min-w-0 flex-1 flex-col items-center gap-2 px-0.5 text-center">
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                  i < current
                    ? "bg-[#0F7A56] text-white"
                    : i === current
                      ? "bg-brand text-lime ring-4 ring-lime/60"
                      : "border-2 border-[#CBE9DD] bg-white text-[#5D5952]"
                }`}
              >
                {i < current ? <Check className="h-4 w-4" aria-hidden /> : i + 1}
              </span>
              <span className={`text-[11px] leading-tight sm:text-xs ${i === current ? "font-bold text-[#111111]" : "text-[#5D5952]"}`}>{step.label}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#CBE9DD] pt-4">
        <div className="min-w-0 text-xs text-[#4D4942]">
          {order.currentLocation && (
            <p className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#0F7A56]" aria-hidden />
              {order.currentLocation}
            </p>
          )}
          {order.estimatedDelivery && <p className="mt-1">Expected: {order.estimatedDelivery}</p>}
        </div>
        <Link
          href={`/orders/${order.id}`}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-5 text-xs font-semibold text-white transition hover:bg-brand-hover"
        >
          Track this order <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    </section>
  );
}

export function OrderRows({ orders }: { orders: Order[] }) {
  return (
    <ul className="divide-y divide-[#F0EDE7]">
      {orders.map((order) => (
        <li key={order.id}>
          <Link href={`/orders/${order.id}`} className="group -mx-2 flex items-center gap-3 rounded-xl px-2 py-3 transition hover:bg-[#EFFAF5]">
            <Thumb order={order} />
            <span className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-[#111111]">{itemSummary(order)}</span>
                <span className="block truncate text-xs text-[#6E6A63]">
                  {order.orderCode} · {new Date(order.createdAt).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })}
                </span>
              </span>
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-sm font-bold text-[#111111]">{formatNaira(order.totalKobo)}</span>
                <StatusPill order={order} />
              </span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-[#6E6A63] transition group-hover:translate-x-0.5" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function NoOrders() {
  return (
    <div className="flex flex-col items-center rounded-xl bg-[#EFFAF5] px-4 py-8 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand text-lime">
        <ShoppingBag className="h-5 w-5" aria-hidden />
      </span>
      <p className="mt-3 text-sm font-semibold text-[#111111]">You have no orders yet</p>
      <p className="mt-1 text-xs text-[#5D5952]">When you buy something, you can follow it here.</p>
      <Link href="/shop" className="mt-4 inline-flex h-11 items-center rounded-full bg-brand px-6 text-xs font-semibold text-white transition hover:bg-brand-hover">
        Start shopping
      </Link>
    </div>
  );
}
