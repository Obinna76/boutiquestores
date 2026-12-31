"use client";

import { Phone, Truck } from "lucide-react";
import type { CarrierInfo, TrackingStatus } from "@/types/store";
import { buildWhatsAppUrl, normalizeNigerianWhatsApp } from "@/lib/utils/whatsapp";
import { WhatsAppLink } from "@/components/ui/WhatsAppLink";
import { DashCard } from "@/components/ui/dashboard-cards";

const RIDER_STAGES: TrackingStatus[] = ["in_transit", "out_for_delivery", "delivered"];

/** True when there is a rider, courier or waybill to show the buyer. */
export function hasDeliveryContact(carrier: CarrierInfo | undefined, status: TrackingStatus): carrier is CarrierInfo {
  if (!carrier || status === "cancelled") return false;
  return Boolean((carrier.riderName && RIDER_STAGES.includes(status)) || carrier.courierName || carrier.waybillNumber);
}

/** Who is delivering the order. The rider's name and contact buttons appear once the order is on its way. */
export function DeliveryRiderCard({
  carrier,
  status,
  orderCode,
  buyerName,
}: {
  carrier: CarrierInfo;
  status: TrackingStatus;
  orderCode: string;
  buyerName: string;
}) {
  const rider = RIDER_STAGES.includes(status) ? carrier.riderName : undefined;
  const riderPhone = rider ? carrier.riderPhone : undefined;
  const waNumber = riderPhone ? normalizeNigerianWhatsApp(riderPhone) : null;
  const name = rider ?? carrier.courierName ?? "Delivery";

  return (
    <DashCard title={rider ? "Your rider" : "Your delivery"}>
      <div className="flex items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#EFFAF5] font-sans text-lg font-extrabold text-[#0B5A40]">
          {rider ? rider.trim().charAt(0).toUpperCase() : <Truck className="h-5 w-5" aria-hidden />}
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold break-words text-[#111111]">{name}</p>
          {rider && carrier.courierName && <p className="text-xs text-[#5D5952]">{carrier.courierName}</p>}
          {riderPhone && <p className="text-xs text-[#5D5952]">{riderPhone}</p>}
          {carrier.waybillNumber && <p className="text-xs break-all text-[#5D5952]">Waybill: {carrier.waybillNumber}</p>}
        </div>
      </div>
      {riderPhone && (
        <div className="mt-4 flex gap-2">
          <a
            href={`tel:${riderPhone.replace(/\s/g, "")}`}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand-hover"
          >
            <Phone className="h-4 w-4" aria-hidden /> Call
          </a>
          {waNumber && (
            <div className="flex-1">
              <WhatsAppLink
                large
                href={buildWhatsAppUrl(`Hello ${rider}, this is about the delivery of order ${orderCode} to ${buyerName}.`, waNumber)}
              />
            </div>
          )}
        </div>
      )}
    </DashCard>
  );
}
