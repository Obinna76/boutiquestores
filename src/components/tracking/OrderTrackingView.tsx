"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, MapPin, Phone, Store, UserRound } from "lucide-react";
import { DeliveryRiderCard, hasDeliveryContact } from "@/components/tracking/DeliveryRiderCard";
import { OrderRouteCard } from "@/components/tracking/OrderRouteCard";
import { OrderStatusCard } from "@/components/tracking/OrderStatusCard";
import { OrderTimeline } from "@/components/tracking/OrderTimeline";
import { canConfirmReceipt, ReceiptCard } from "@/components/tracking/ReceiptCard";
import { RefundSection } from "@/components/tracking/RefundSection";
import { DashCard } from "@/components/ui/dashboard-cards";
import { Stagger, StaggerItem } from "@/components/ui/motion";
import { WhatsAppLink } from "@/components/ui/WhatsAppLink";
import { STORE_INFO } from "@/lib/constants/store";
import { SELLER_DELIVERY_LABELS } from "@/lib/sellers/delivery-steps";
import { formatNaira } from "@/lib/utils/currency";
import { buildTransferProofWhatsAppUrl, buildWhatsAppUrl } from "@/lib/utils/whatsapp";
import { amountDueKobo } from "@/lib/wallet/split";
import type { Order, PaymentStatus, SellerDeliveryStatus } from "@/types/store";

interface OrderTrackingViewProps {
  order: Order;
  /** "summary": status, receipt, items and contacts. "details": the location card, delivery history and sellers. */
  view?: "summary" | "details";
}

const PAYMENT_BADGES: Record<PaymentStatus, { label: string; className: string }> = {
  paid: { label: "Paid", className: "bg-emerald-100 text-emerald-800" },
  awaiting_transfer: { label: "Awaiting transfer", className: "bg-amber-100 text-amber-900" },
  pay_on_delivery: { label: "Pay on delivery", className: "bg-[#DDEBFB] text-[#184F90]" },
  pay_on_pickup: { label: "Pay on pickup", className: "bg-[#DDEBFB] text-[#184F90]" },
  pending: { label: "Payment pending", className: "bg-amber-100 text-amber-900" },
  failed: { label: "Payment failed", className: "bg-rose-100 text-rose-800" },
  refunded: { label: "Refunded", className: "bg-stone-200 text-stone-800" },
};

const pill = "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold";

export function OrderTrackingView({ order: loaded, view = "summary" }: OrderTrackingViewProps) {
  const [completedAt, setCompletedAt] = useState(loaded.completedAt);
  const order: Order = { ...loaded, completedAt };

  if (view === "details") {
    return (
      <Stagger className="grid gap-4 sm:gap-5 lg:grid-cols-12 lg:items-start">
        <div className="space-y-4 sm:space-y-5 lg:col-span-7">
          <StaggerItem>
            <OrderRouteCard order={order} />
          </StaggerItem>
          <StaggerItem>
            <OrderTimeline events={order.trackingHistory} />
          </StaggerItem>
        </div>
        <div className="space-y-4 sm:space-y-5 lg:col-span-5">
          <StaggerItem>
            <SellersCard order={order} />
          </StaggerItem>
          <StaggerItem>
            <HelpCard order={order} />
          </StaggerItem>
          <StaggerItem>
            <Link
              href={`/orders/${order.id}`}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-brand px-5 text-sm font-semibold text-white transition hover:bg-brand-hover"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden /> Back to order summary
            </Link>
          </StaggerItem>
        </div>
      </Stagger>
    );
  }

  return (
    <Stagger className="grid gap-4 sm:gap-5 lg:grid-cols-12 lg:items-start">
      <div className="space-y-4 sm:space-y-5 lg:col-span-7">
        <StaggerItem>
          <OrderStatusCard order={order} />
        </StaggerItem>
        {order.refunds && order.refunds.length > 0 && (
          <StaggerItem>
            <RefundSection orderCode={order.orderCode} phone={order.customer.phone} refunds={order.refunds} />
          </StaggerItem>
        )}
        {canConfirmReceipt(order) && (
          <StaggerItem>
            <ReceiptCard order={order} onConfirmed={setCompletedAt} />
          </StaggerItem>
        )}
        {hasDeliveryContact(order.carrierInfo, order.trackingStatus) && (
          <StaggerItem>
            <DeliveryRiderCard
              carrier={order.carrierInfo}
              status={order.trackingStatus}
              orderCode={order.orderCode}
              buyerName={order.customer.fullName}
            />
          </StaggerItem>
        )}
        <StaggerItem>
          <ItemsCard order={order} />
        </StaggerItem>
      </div>
      <div className="space-y-4 sm:space-y-5 lg:col-span-5">
        <StaggerItem>
          <RecipientCard order={order} />
        </StaggerItem>
        <StaggerItem>
          <HelpCard order={order} />
        </StaggerItem>
      </div>
    </Stagger>
  );
}

function RecipientCard({ order }: { order: Order }) {
  const isPickup = order.fulfillmentType === "pickup";
  const address = isPickup ? STORE_INFO.address.full : order.deliveryAddress;
  const rows = [
    { icon: UserRound, label: "Name", value: order.customer.fullName },
    { icon: Phone, label: "Phone", value: order.customer.phone },
    ...(address ? [{ icon: isPickup ? Store : MapPin, label: isPickup ? "Collect from" : "Address", value: address }] : []),
  ];
  return (
    <DashCard title={isPickup ? "Pickup details" : "Delivering to"}>
      <dl className="space-y-3">
        {rows.map(({ icon: Icon, label, value }) => (
          <div key={label} className="flex gap-3">
            <dt className="mt-0.5 shrink-0 text-[#0F7A56]">
              <Icon className="h-4 w-4" aria-hidden />
              <span className="sr-only">{label}</span>
            </dt>
            <dd className="min-w-0 text-sm break-words text-[#111111]">{value}</dd>
          </div>
        ))}
      </dl>
    </DashCard>
  );
}

function ItemsCard({ order }: { order: Order }) {
  const badge = PAYMENT_BADGES[order.paymentStatus];
  const wallet = order.walletKobo ?? 0;
  return (
    <DashCard title="Items in this order" count={order.items.reduce((sum, item) => sum + item.quantity, 0)}>
      <ul className="divide-y divide-[#F0EDE7]">
        {order.items.map((item) => (
          <li key={item.sku}>
            <Link href={`/shop/product/${item.slug}`} className="group flex items-center gap-3 py-3">
              <span className="relative h-16 w-14 shrink-0 overflow-hidden rounded-xl bg-[#EFEDE8]">
                <Image src={item.imageUrl} alt="" fill sizes="56px" className="object-cover" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-sm font-semibold text-[#111111] group-hover:underline">{item.name}</span>
                <span className="mt-0.5 block text-xs text-[#6E6A63]">
                  {item.color} · Size {item.size} · Qty {item.quantity}
                </span>
              </span>
              <span className="shrink-0 text-sm font-semibold text-[#111111] tabular-nums">
                {formatNaira(item.unitPriceKobo * item.quantity)}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <dl className="mt-1 space-y-2 border-t border-[#E7E3DB] pt-4 text-sm text-[#5D5952] tabular-nums">
        <AmountRow label="Subtotal" value={formatNaira(order.subtotalKobo)} />
        <AmountRow
          label={order.fulfillmentType === "pickup" ? "In-store pickup" : "Delivery fee"}
          value={order.deliveryFeeKobo === 0 ? "Free" : formatNaira(order.deliveryFeeKobo)}
        />
        <div className="flex items-center justify-between gap-3 pt-1 text-base font-extrabold text-[#111111]">
          <dt className="flex items-center gap-2">
            Total <span className={`${pill} ${badge.className}`}>{badge.label}</span>
          </dt>
          <dd>{formatNaira(order.totalKobo)}</dd>
        </div>
        {wallet > 0 && (
          <>
            <AmountRow label="From wallet" value={`−${formatNaira(wallet)}`} />
            <AmountRow label="Paid by Paystack" value={formatNaira(amountDueKobo(order))} />
          </>
        )}
      </dl>

      {order.paymentStatus === "awaiting_transfer" && (
        <div className="mt-4">
          <WhatsAppLink
            large
            label="Send transfer receipt"
            href={buildTransferProofWhatsAppUrl({
              orderCode: order.orderCode,
              totalKobo: order.totalKobo,
              customerName: order.customer.fullName,
            })}
          />
        </div>
      )}
    </DashCard>
  );
}

function AmountRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt>{label}</dt>
      <dd className="font-medium text-[#111111]">{value}</dd>
    </div>
  );
}

const SELLER_STATUS_CLASS: Partial<Record<SellerDeliveryStatus, string>> = {
  awaiting_packing: "bg-amber-100 text-amber-900",
  cancelled: "bg-rose-100 text-rose-800",
};

/** Each shop in the order, its state, and how far its part of the order has come. */
function SellersCard({ order }: { order: Order }) {
  const sellerIds = order.sellerIds ?? [];
  if (sellerIds.length === 0) return null;
  return (
    <DashCard title="Sellers in this order" count={sellerIds.length}>
      <ul className="divide-y divide-[#F0EDE7]">
        {sellerIds.map((sellerId) => {
          const status = order.sellerDeliveries?.[sellerId]?.status ?? "awaiting_packing";
          const location = order.sellerLocations?.[sellerId];
          return (
            <li key={sellerId} className="flex items-start gap-3 py-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EFFAF5] text-[#0F7A56]">
                <Store className="h-4 w-4" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold break-words text-[#111111]">{order.sellerNames?.[sellerId] ?? "Seller"}</p>
                {location && <p className="text-xs text-[#6E6A63]">{location}</p>}
                <span className={`mt-2 inline-block ${pill} ${SELLER_STATUS_CLASS[status] ?? "bg-emerald-100 text-emerald-800"}`}>
                  {SELLER_DELIVERY_LABELS[status]}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </DashCard>
  );
}

function HelpCard({ order }: { order: Order }) {
  return (
    <DashCard title="Need help with this order?">
      <p className="-mt-1 mb-4 text-sm text-[#5D5952]">Chat with us and we will check it for you.</p>
      <WhatsAppLink
        large
        label="Chat on WhatsApp"
        href={buildWhatsAppUrl(`Hello 9ja Boutique Stores! I need an update on Order *${order.orderCode}*.`)}
      />
    </DashCard>
  );
}
