import { TRACKING_STAGE_LABELS } from "@/lib/constants/store";
import { isOrderFinished, orderTone } from "@/lib/tracking/order-tone";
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

/** The colored status label for one order. Shared by the customer and admin lists. */
export function OrderStatusPill({ order }: { order: Order }) {
  const badge = statusBadge(order);
  return <span className={`w-fit shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${badge.className}`}>{badge.label}</span>;
}
