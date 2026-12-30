"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { Clock, Phone, Truck } from "lucide-react";
import { fetchSellerOrders, postSellerDelivery } from "@/lib/sellers/client";
import { SELLER_DELIVERY_LABELS } from "@/lib/sellers/delivery-steps";
import { needsSeller, nextSellerStep, sellerOrderShortStatus } from "@/lib/sellers/order-view";
import { formatNaira } from "@/lib/utils/currency";
import { useAccountStore } from "@/lib/store/account-store";
import { usePublishBadge } from "@/lib/store/workspace-badges";
import { BusinessAuthCard } from "@/components/partner/BusinessAuthCard";
import { Progress } from "@/components/partner/Progress";
import { inputClass, labelClass } from "@/components/partner/ui";
import { Card, LoadProblem, PageHead, Pill, Toast, WorkspaceSkeleton, formatWhen, primaryButton, secondaryButton } from "@/components/partner/workspace";
import type { SellerDeliveryStatus } from "@/types/store";
import type { SellerOrderView, SellerRiderView } from "@/lib/sellers/seller-orders";

const BACK = { href: "/sell/dashboard?tab=orders", label: "Orders" };

/** One order for the signed-in seller, on its own page. */
export function SellerOrderDetail({ orderId }: { orderId: string }) {
  const status = useAccountStore((s) => s.status);
  const [orders, setOrders] = useState<SellerOrderView[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (status !== "signed_in") return;
    let active = true;
    // Reloads every minute so the rider's accept, pickup and delivery show up without a refresh.
    const load = () =>
      fetchSellerOrders()
        .then((list) => {
          if (!active) return;
          setOrders(list);
          setLoadError(null);
        })
        .catch((err: unknown) => active && setLoadError(err instanceof Error ? err.message : "Could not load this order."));
    void load();
    const timer = window.setInterval(load, 60_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [status, orderId]);

  usePublishBadge("orders", (orders ?? []).filter(needsSeller).length);
  const closeToast = useCallback(() => {
    setError(null);
    setNotice(null);
  }, []);

  if (status === "signed_out") return <BusinessAuthCard businessType="seller" />;
  // A failed background refresh keeps the order on screen; only the first load shows the problem.
  if (!orders) return loadError ? <LoadProblem message={loadError} /> : <WorkspaceSkeleton label="Loading order" />;

  const order = orders.find((o) => o.id === orderId);
  if (!order) return <PageHead back={BACK} title="Order not found" subtitle="This order is not on your account." />;

  return (
    <>
      <OrderView
        order={order}
        onUpdated={(updated, message) => {
          setOrders((list) => (list ?? []).map((o) => (o.id === updated.id ? updated : o)));
          setError(null);
          setNotice(message);
        }}
        onError={setError}
      />
      <Toast error={error} notice={notice} onClose={closeToast} />
    </>
  );
}

const ACTION: Partial<Record<SellerDeliveryStatus, { title: string; text: string; button: string; done: string }>> = {
  packed: { title: "Pack this order", text: "", button: "Mark as packed", done: "Marked as packed." },
  at_collection_centre: {
    title: "Take it to the collection centre",
    text: "Hand the parcel to the officer at your state's collection centre, then confirm here.",
    button: "I have handed it over",
    done: "Marked as handed over. The centre will confirm it.",
  },
};

function OrderView({
  order,
  onUpdated,
  onError,
}: {
  order: SellerOrderView;
  onUpdated: (order: SellerOrderView, message: string) => void;
  onError: (message: string | null) => void;
}) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const next = nextSellerStep(order);
  const action = next && order.readyToPack ? ACTION[next] : undefined;
  const shortStatus = sellerOrderShortStatus(order);
  const cancelled = order.delivery.status === "cancelled";

  async function advance() {
    if (!next || !action || busy) return;
    setBusy(true);
    onError(null);
    try {
      onUpdated(await postSellerDelivery(order.id, next, note), action.done);
      setNote("");
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not update this order.");
    } finally {
      setBusy(false);
    }
  }

  const events = [
    ...order.delivery.history.map((e) => ({ label: SELLER_DELIVERY_LABELS[e.status], at: e.timestamp, note: e.note })),
    ...order.riderEvents.map((e) => ({ label: e.label, at: e.at, note: undefined })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  return (
    <div className="space-y-5">
      <PageHead back={BACK} title={order.orderCode} subtitle={`Ordered ${formatWhen(order.createdAt)}`} action={<Pill tone={shortStatus.tone}>{shortStatus.label}</Pill>} />

      {!cancelled && (
        <Card className="sm:py-6">
          <Progress label="Order progress" {...progressOf(order)} />
        </Card>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-3">
          {action ? (
            <section className="rounded-2xl border border-[#9FD4BF] bg-[#EFFAF5] p-4 sm:p-5">
              <h2 className="font-sans text-lg font-bold">{action.title}</h2>
              <p className="mt-1 text-sm text-[#3F4A45]">{action.text || (order.sameState ? "A rider will collect it from your shop." : "Then take it to your state's collection centre.")}</p>
              {order.deliveryDeadline && (
                <p className="mt-3 flex items-start gap-2 text-sm">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#8A5200]" aria-hidden />
                  <span>
                    <strong className="font-semibold">
                      {order.sameState ? "Pack" : "Hand over"} by {formatWhen(order.deliveryDeadline)}.
                    </strong>{" "}
                    Late items are cancelled and refunded.
                  </span>
                </p>
              )}
              <label className={`${labelClass} mt-4`}>
                Note (optional)
                <input type="text" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="e.g. two bags, handle with care" className={`${inputClass} bg-white`} />
              </label>
              <button type="button" onClick={() => void advance()} disabled={busy} className={`${primaryButton} mt-4 h-12 w-full`}>
                {busy ? "Saving…" : action.button}
              </button>
            </section>
          ) : (
            <Card>
              <p className={`text-sm ${cancelled ? "text-rose-800" : "text-[#3F4A45]"}`}>{waitingText(order)}</p>
            </Card>
          )}

          <Card title="Your items">
            <ul className="divide-y divide-[#F0EDE7]">
              {order.items.map((item) => (
                <li key={`${item.sku}-${item.productId}`} className="flex items-center gap-3 py-3 first:pt-0">
                  <span className="relative h-16 w-14 shrink-0 overflow-hidden rounded-lg bg-[#EFEDE8]">
                    {item.imageUrl && <Image src={item.imageUrl} alt="" fill sizes="56px" className="object-cover" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{item.name}</span>
                    <span className="mt-0.5 block text-sm text-[#5D5952]">
                      Size {item.size} · {item.color} · Qty {item.quantity}
                    </span>
                  </span>
                  <span className="text-sm font-semibold tabular-nums">{formatNaira(item.unitPriceKobo * item.quantity)}</span>
                </li>
              ))}
            </ul>
            <p className="flex justify-between border-t border-[#E9E5DC] pt-3 text-sm font-bold">
              <span>
                Items total <span className="font-normal text-[#6E6A63]">before commission</span>
              </span>
              <span className="tabular-nums">{formatNaira(order.itemsSubtotalKobo)}</span>
            </p>
          </Card>
        </div>

        <div className="space-y-4 lg:col-span-2">
          {order.rider && <RiderCard rider={order.rider} />}
          <Card title="History">
            {events.length === 0 ? (
              <p className="text-sm text-[#6E6A63]">Each step is recorded here as it happens.</p>
            ) : (
              <ol>
                {events.map((event, i) => (
                  <li key={`${event.label}-${event.at}`} className="relative flex gap-3 pb-4 last:pb-0">
                    {i < events.length - 1 && <span aria-hidden className="absolute top-4 bottom-0 left-[4.5px] w-px bg-[#DED9D0]" />}
                    <span aria-hidden className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${i === 0 ? "bg-[#0F7A56]" : "bg-[#CFC9BE]"}`} />
                    <span className="min-w-0 text-sm">
                      <span className="block font-semibold">{event.label}</span>
                      <span className="block text-xs text-[#6E6A63]">{formatWhen(event.at)}</span>
                      {event.note && <span className="mt-1 block text-[#4D4942]">{event.note}</span>}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

function progressOf(order: SellerOrderView): { steps: string[]; done: number } {
  const { status } = order.delivery;
  const stage = order.rider?.stage;
  const delivered = status === "delivered" || stage === "delivered";
  const withRider = stage === "collected" || stage === "out_for_delivery" || status === "out_for_delivery";
  if (order.sameState) {
    const steps = ["Paid", "Packed", "With rider", "Delivered"];
    return { steps, done: delivered ? 4 : !order.readyToPack ? 0 : withRider ? 3 : status === "awaiting_packing" ? 1 : 2 };
  }
  const steps = ["Paid", "Packed", "At the centre", "Collected", "Delivered"];
  if (delivered) return { steps, done: 5 };
  if (!order.readyToPack) return { steps, done: 0 };
  if (status === "awaiting_packing") return { steps, done: 1 };
  if (status === "packed") return { steps, done: 2 };
  return { steps, done: status === "at_collection_centre" ? 3 : 4 };
}

/** What the seller is waiting for, when there is nothing for them to do. */
function waitingText(order: SellerOrderView): string {
  const { status } = order.delivery;
  if (status === "cancelled") return "Cancelled because the deadline passed. The customer is being refunded.";
  if (status === "delivered" || order.rider?.stage === "delivered") return "Delivered to the customer. Nothing left to do.";
  if (!order.readyToPack) return "Do not pack yet. The packing button appears here once the customer's payment is confirmed.";
  if (order.rider?.stage === "collected" || order.rider?.stage === "out_for_delivery") return "The rider has it and is taking it to the customer.";
  if (status === "packed") return order.rider ? "Packed. The rider is coming to your shop to collect it." : "Packed. Waiting for a rider to accept it and collect it from your shop.";
  if (status === "at_collection_centre") return "Handed over. Waiting for the collection centre to confirm it.";
  return "9ja Boutique Stores has it and is delivering it to the customer.";
}

const RIDER_STAGE: Record<SellerRiderView["stage"], string> = {
  accepted: "On the way to you",
  collected: "Has your parcel",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
};

function RiderCard({ rider }: { rider: SellerRiderView }) {
  return (
    <Card title="Rider">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-lime">
          <Truck className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{rider.name}</p>
          <p className="text-sm text-[#5D5952]">{RIDER_STAGE[rider.stage]}</p>
        </div>
      </div>
      {rider.phone && (
        <a href={`tel:${rider.phone.replace(/\s/g, "")}`} className={`${secondaryButton} mt-4 w-full`}>
          <Phone className="h-4 w-4" aria-hidden />
          Call {rider.phone}
        </a>
      )}
    </Card>
  );
}
