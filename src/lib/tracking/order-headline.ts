import { TRACKING_STAGE_LABELS } from "@/lib/constants/store";
import { isOrderFinished, orderTone } from "@/lib/tracking/order-tone";
import type { Order, TrackingStatus } from "@/types/store";

export interface OrderHeadline {
  title: string;
  message: string;
}

const STAGE_HEADLINES: Record<TrackingStatus, OrderHeadline> = {
  order_placed: { title: "We have your order", message: "It will be packed soon." },
  payment_confirmed: { title: "Payment confirmed", message: "Your items are being packed." },
  packed: { title: "Your order is packed", message: "Next, it leaves for delivery." },
  dispatched: { title: "Your order is on the move", message: "It has left and is heading your way." },
  in_transit: { title: "Your order is on the move", message: "It is travelling to your area." },
  out_for_delivery: { title: "Your order is almost there", message: "Keep your phone close, your rider may call." },
  ready_for_pickup: { title: "Ready for you to collect", message: "Bring your order code to the store." },
  delivered: { title: "Your order was delivered", message: "We hope you love it." },
  picked_up: { title: "You collected your order", message: "We hope you love it." },
  cancelled: { title: "This order was cancelled", message: "Message us if you have any questions." },
};

/** The short status shown beside the dot on the green tracking cards. */
export function orderStatusText(order: Order): string {
  if (orderTone(order) === "waiting") return "Awaiting payment";
  if (order.completedAt && order.trackingStatus !== "cancelled") return "Completed";
  return TRACKING_STAGE_LABELS[order.trackingStatus];
}

/** What is happening with an order, in the customer's words. Payment problems come before the delivery stage. */
export function orderHeadline(order: Order): OrderHeadline {
  if (order.trackingStatus === "cancelled") {
    return order.refunds?.length
      ? { title: STAGE_HEADLINES.cancelled.title, message: "See your refund below." }
      : STAGE_HEADLINES.cancelled;
  }
  if (order.completedAt) return { title: "Order complete", message: "Thank you for shopping with us." };
  if (!isOrderFinished(order)) {
    if (order.paymentStatus === "pending" || order.paymentStatus === "awaiting_transfer") {
      return { title: "Waiting for your payment", message: "We start packing once your payment is confirmed." };
    }
    if (order.paymentStatus === "failed") {
      return { title: "Your payment did not go through", message: "Message us if you need help with this order." };
    }
  }
  return STAGE_HEADLINES[order.trackingStatus];
}
