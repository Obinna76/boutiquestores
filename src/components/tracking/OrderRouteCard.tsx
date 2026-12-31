"use client";

import { MapPin } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { StatusDot } from "@/components/tracking/StatusDot";
import { orderStatusText } from "@/lib/tracking/order-headline";
import { orderTone } from "@/lib/tracking/order-tone";
import { getActiveStepIndex, getTrackingStepsForOrder } from "@/lib/tracking/tracking-service";
import type { Order } from "@/types/store";

type Point = readonly [x: number, y: number];

/** The drawn route: two joined curves from the origin ring to the destination pin. */
const CURVES: readonly (readonly [Point, Point, Point, Point])[] = [
  [[75, 170], [140, 165], [175, 105], [240, 100]],
  [[240, 100], [295, 95], [330, 60], [365, 42]],
];
const ROUTE = "M75 170 C 140 165, 175 105, 240 100 C 295 95, 330 60, 365 42";
const SAMPLES = 24;

function pointAt(progress: number): Point {
  const scaled = Math.min(progress, 1) * CURVES.length;
  const index = Math.min(Math.floor(scaled), CURVES.length - 1);
  const t = scaled - index;
  const u = 1 - t;
  const [a, b, c, d] = CURVES[index];
  const at = (axis: 0 | 1) => u ** 3 * a[axis] + 3 * u ** 2 * t * b[axis] + 3 * u * t ** 2 * c[axis] + t ** 3 * d[axis];
  return [at(0), at(1)];
}

/** Current location over a stylised route. The marker travels as far along the route as the order has come. */
export function OrderRouteCard({ order }: { order: Order }) {
  const reducedMotion = useReducedMotion();
  const tone = orderTone(order);
  const cancelled = order.trackingStatus === "cancelled";
  const lastStep = getTrackingStepsForOrder(order.fulfillmentType).length - 1;
  const progress = cancelled
    ? 0
    : order.completedAt
      ? 1
      : getActiveStepIndex(order.fulfillmentType, order.trackingStatus) / lastStep;
  const travelled = Array.from({ length: SAMPLES + 1 }, (_, i) => pointAt((progress * i) / SAMPLES));
  const move = { duration: 1.4, delay: 0.2, ease: "easeInOut" } as const;

  return (
    <section aria-label="Current location" className="relative flex min-h-[240px] flex-col justify-between overflow-hidden rounded-3xl bg-brand p-5 text-white sm:p-7">
      <svg aria-hidden viewBox="0 0 420 220" className="pointer-events-none absolute inset-y-0 right-0 h-full w-[70%]">
        <path
          d="M60 0 V220 M140 0 V220 M220 0 V220 M300 0 V220 M0 55 H420 M0 115 H420 M0 175 H420"
          stroke="#145540"
          strokeWidth="1"
        />
        <path d={ROUTE} fill="none" stroke="#D4F53C" strokeOpacity={cancelled ? 0.25 : 0.55} strokeWidth="2.5" strokeDasharray="5 4" />
        <circle cx="75" cy="170" r="8" fill="#145540" stroke="#D4F53C" strokeWidth="2" />
        <circle cx="365" cy="42" r="9" fill="#D4F53C" fillOpacity="0.22" />
        <circle cx="365" cy="42" r="4" fill="#FFFFFF" />
        {progress > 0 && (
          <motion.path
            d={`M${travelled.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L")}`}
            fill="none"
            stroke="#D4F53C"
            strokeWidth="3.5"
            strokeLinecap="round"
            initial={reducedMotion ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={move}
          />
        )}
        {!cancelled && (
          <motion.g
            initial={{ x: travelled[0][0], y: travelled[0][1] }}
            animate={{ x: travelled.map(([x]) => x), y: travelled.map(([, y]) => y) }}
            transition={move}
          >
            <circle r="15" fill="#D4F53C" fillOpacity="0.22" />
            <circle r="6" fill="#D4F53C" stroke="#0B3D2E" strokeWidth="2" />
          </motion.g>
        )}
      </svg>

      <div className="relative max-w-[16rem]">
        <p className="font-mono text-xs font-semibold text-white/80">{order.orderCode}</p>
        <p className="mt-5 text-xs text-white/75">Current location</p>
        <p className="mt-1 flex items-start gap-2 text-base leading-snug font-semibold">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-lime" aria-hidden />
          <span className="min-w-0 break-words">{order.currentLocation || "Not available yet"}</span>
        </p>
      </div>

      <span className="relative mt-8 inline-flex items-center gap-2 self-start rounded-full bg-brand-hover px-3 py-1.5 text-xs font-semibold">
        <StatusDot tone={tone} />
        {orderStatusText(order)}
      </span>
    </section>
  );
}
