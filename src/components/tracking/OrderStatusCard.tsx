"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  CalendarClock,
  Check,
  ChevronRight,
  Copy,
  Home,
  MapPin,
  Package,
  ReceiptText,
  Route,
  Store,
  Truck,
  type LucideIcon,
} from "lucide-react";
import { motion } from "motion/react";
import { StatusDot } from "@/components/tracking/StatusDot";
import { orderHeadline, orderStatusText } from "@/lib/tracking/order-headline";
import { orderTone } from "@/lib/tracking/order-tone";
import { formatTrackingDate, getActiveStepIndex, getTrackingStepsForOrder } from "@/lib/tracking/tracking-service";
import type { Order, TrackingStatus } from "@/types/store";

const EASE = [0.22, 1, 0.36, 1] as const;

const STEP_ICONS: Partial<Record<TrackingStatus, LucideIcon>> = {
  order_placed: ReceiptText,
  payment_confirmed: Check,
  packed: Package,
  in_transit: Route,
  out_for_delivery: Truck,
  delivered: Home,
  ready_for_pickup: Store,
  picked_up: Check,
};

/** The first card on the order page: what is happening now, how far along it is, and the way to the full history. */
export function OrderStatusCard({ order }: { order: Order }) {
  const tone = orderTone(order);
  const headline = orderHeadline(order);
  const cancelled = order.trackingStatus === "cancelled";
  const showEta = Boolean(order.estimatedDelivery) && (tone === "active" || tone === "ready");
  const latest = order.trackingHistory[0];

  return (
    <section aria-label="Order status" className="overflow-hidden rounded-3xl bg-brand text-white">
      <div className="p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold">
            <StatusDot tone={tone} />
            {orderStatusText(order)}
          </span>
          <CopyCode code={order.orderCode} />
        </div>

        <h2 className="mt-5 font-sans text-2xl font-extrabold tracking-tight text-balance sm:text-3xl">{headline.title}</h2>
        <p className="mt-1.5 text-sm text-white/80">{headline.message}</p>

        {showEta && (
          <p className="mt-4 flex items-start gap-2 text-sm font-semibold text-lime">
            <CalendarClock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>Expected: {order.estimatedDelivery}</span>
          </p>
        )}

        {!cancelled && <Progress order={order} />}
      </div>

      <Link
        href={`/orders/${order.id}/details`}
        className="group flex min-h-16 items-center gap-3 bg-brand-hover px-5 py-3.5 transition-colors hover:bg-[#1B6B51] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-lime sm:px-7"
      >
        <MapPin className="h-5 w-5 shrink-0 text-lime" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold break-words">{order.currentLocation || "Location not available yet"}</span>
          {latest && <span className="block text-xs text-white/75">Updated {formatTrackingDate(latest.timestamp)}</span>}
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-lime">
          Full history
          <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </span>
      </Link>
    </section>
  );
}

function Progress({ order }: { order: Order }) {
  const steps = getTrackingStepsForOrder(order.fulfillmentType);
  const last = steps.length - 1;
  const current = order.completedAt ? last : getActiveStepIndex(order.fulfillmentType, order.trackingStatus);
  // The line runs between the centres of the first and last step.
  const inset = `${50 / steps.length}%`;

  return (
    <div className="relative mt-7 -mx-2 sm:mx-0">
      <div aria-hidden className="absolute top-5 h-1 -translate-y-1/2 rounded-full bg-[#2A6B54]" style={{ left: inset, right: inset }}>
        <motion.div
          className="h-full origin-left rounded-full bg-lime"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: current / last }}
          transition={{ duration: 0.9, delay: 0.15, ease: EASE }}
        />
      </div>
      <ol className="relative flex">
        {steps.map((step, i) => {
          const Icon = STEP_ICONS[step.key] ?? Package;
          const isCurrent = i === current;
          const isDone = i < current || (isCurrent && current === last);
          return (
            <li key={step.key} aria-current={isCurrent ? "step" : undefined} className="flex min-w-0 flex-1 flex-col items-center gap-2 px-0.5 text-center">
              <motion.span
                className={`flex h-10 w-10 items-center justify-center rounded-full ${
                  isCurrent
                    ? "bg-lime text-brand ring-4 ring-[#3C6B3A]"
                    : isDone
                      ? "bg-lime text-brand"
                      : "border-2 border-[#2A6B54] bg-brand text-white/60"
                }`}
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.35, delay: 0.15 + i * 0.12, ease: EASE }}
              >
                {isDone && !isCurrent ? <Check className="h-5 w-5" strokeWidth={2.5} aria-hidden /> : <Icon className="h-5 w-5" aria-hidden />}
              </motion.span>
              <span className={`text-[11px] leading-tight sm:text-xs ${isCurrent ? "font-bold text-white" : "text-white/75"}`}>
                {step.label}
                {isDone && <span className="sr-only"> (done)</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // Copying can be blocked. The code stays on screen to copy by hand.
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copy order code ${code}`}
      className="-mx-2 inline-flex min-h-11 items-center gap-2 rounded-lg px-2 font-mono text-xs font-semibold text-white/90 transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-lime"
    >
      {code}
      {copied ? <Check className="h-4 w-4 text-lime" aria-hidden /> : <Copy className="h-4 w-4 text-white/70" aria-hidden />}
      <span role="status" className="sr-only">
        {copied ? "Order code copied" : ""}
      </span>
    </button>
  );
}
