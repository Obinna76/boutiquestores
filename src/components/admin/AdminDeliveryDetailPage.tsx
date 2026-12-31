"use client";

import { adminPath } from "@/lib/utils/admin-path";
import { DashLoading } from "@/components/ui/motion";
import { PageHead } from "@/components/partner/workspace";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Phone } from "lucide-react";
import { useAdminStore } from "@/lib/store/admin-store";
import { fetchAdminSellers } from "@/lib/sellers/client";
import { buildSellerWhatsAppUrl, buildWhatsAppUrl, normalizeNigerianWhatsApp } from "@/lib/utils/whatsapp";
import { stateName } from "@/lib/constants/nigeria-states";
import { WhatsAppLink } from "@/components/ui/WhatsAppLink";
import type { Seller } from "@/types/store";

/** One package in a delivery bucket: the seller who packed it and the buyer it goes to, with contact details. */
export function AdminDeliveryDetailPage({
  stateId,
  orderId,
  sellerId,
}: {
  stateId: string;
  orderId: string;
  sellerId: string;
}) {
  // The admin frame already keeps the orders in sync, so this page shares them.
  const allOrders = useAdminStore((s) => s.orders);
  const ordersLoaded = useAdminStore((s) => s.ordersLoaded);
  const ordersError = useAdminStore((s) => s.ordersError);
  const orders = ordersLoaded ? allOrders : null;
  const [sellers, setSellers] = useState<Seller[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchAdminSellers()
      .then(setSellers)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load sellers."));
  }, []);

  const order = useMemo(() => orders?.find((o) => o.id === orderId) ?? null, [orders, orderId]);
  const seller = useMemo(() => sellers?.find((s) => s.id === sellerId) ?? null, [sellers, sellerId]);

  const problem = error ?? (order ? null : ordersError);
  if (problem) return <p role="alert" className="rounded-2xl bg-rose-50 p-4 text-sm text-rose-800">{problem}</p>;
  if (!orders || !sellers) return <DashLoading label="Loading delivery" />;

  const backHref = adminPath(`/delivery/${stateId}`);

  if (!order) {
    return (
      <div className="rounded-2xl border border-[#E9E5DC] bg-white p-6">
        <p className="text-sm text-[#111111]">This delivery could not be found.</p>
        <Link href={backHref} className="mt-4 inline-block text-sm font-semibold text-[#0F6A4B] underline underline-offset-4">
          Back to delivery buckets
        </Link>
      </div>
    );
  }

  const sellerName = seller?.businessName ?? order.sellerNames?.[sellerId] ?? "Seller";
  const sellerPhone = seller?.whatsappNumber ?? "";
  const sellerWa = normalizeNigerianWhatsApp(sellerPhone);
  const buyerWa = normalizeNigerianWhatsApp(order.customer.phone);
  const items = order.items.filter((item) => item.sellerId === sellerId);
  const buyerState = stateName(order.deliveryState ?? stateId);

  return (
    <div className="space-y-6">
      <PageHead
        title={order.orderCode}
        subtitle={`${sellerName} → ${order.customer.fullName}`}
      />

      <section className="space-y-3 rounded-2xl border border-[#E9E5DC] bg-white p-5 shadow-[0_1px_2px_rgba(17,17,17,0.04)]">
        <h2 className="text-sm font-bold text-[#111111]">Seller</h2>
        <p className="text-sm font-semibold text-[#111111]">{sellerName}</p>
        <p className="text-sm text-[#6E6A63]">
          {seller?.businessAddress || "No business address on file"}
          {seller?.state ? `, ${stateName(seller.state)}` : ""}
        </p>
        <ContactRow phone={sellerPhone} waHref={sellerWa ? buildSellerWhatsAppUrl({ sellerWhatsApp: sellerPhone, sellerName, orderCode: order.orderCode }) : null} />
      </section>

      <section className="space-y-3 rounded-2xl border border-[#E9E5DC] bg-white p-5 shadow-[0_1px_2px_rgba(17,17,17,0.04)]">
        <h2 className="text-sm font-bold text-[#111111]">Buyer</h2>
        <p className="text-sm font-semibold text-[#111111]">{order.customer.fullName}</p>
        <p className="text-sm text-[#6E6A63]">
          {order.deliveryAddress || "No delivery address"}, {buyerState}
        </p>
        {order.deliveryNote && <p className="text-sm font-semibold text-[#111111]">Note for rider: {order.deliveryNote}</p>}
        {order.customer.email && <p className="text-sm text-[#6E6A63]">{order.customer.email}</p>}
        <ContactRow
          phone={order.customer.phone}
          waHref={
            buyerWa
              ? buildWhatsAppUrl(
                  `Hello ${order.customer.fullName}, this is 9ja Boutique Stores about your delivery ${order.orderCode}.`,
                  buyerWa,
                )
              : null
          }
        />
      </section>

      <section className="space-y-3 rounded-2xl border border-[#E9E5DC] bg-white p-5 shadow-[0_1px_2px_rgba(17,17,17,0.04)]">
        <h2 className="text-sm font-bold text-[#111111]">Items from this seller</h2>
        <ul className="divide-y divide-[#E9E5DC]">
          {items.map((item, index) => (
            <li key={`${item.productId}:${index}`} className="py-2 text-sm text-[#111111]">
              {item.quantity} × {item.name} {item.size ? <span className="text-[#6E6A63]">({item.size})</span> : null}
            </li>
          ))}
          {items.length === 0 && <li className="py-2 text-sm text-[#6E6A63]">No items found for this seller.</li>}
        </ul>
      </section>
    </div>
  );
}

function ContactRow({ phone, waHref }: { phone: string; waHref: string | null }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {phone ? (
        <a href={`tel:${phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-1.5 rounded-full border border-[#DED9D0] px-4 h-10 text-sm font-semibold text-[#111111] hover:bg-[#F6FAF8]">
          <Phone className="h-3.5 w-3.5" /> {phone}
        </a>
      ) : (
        <span className="text-sm text-[#6E6A63]">No phone number</span>
      )}
      <WhatsAppLink href={waHref} />
    </div>
  );
}
