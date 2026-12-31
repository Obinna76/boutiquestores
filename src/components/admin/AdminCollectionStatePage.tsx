"use client";

import { adminPath } from "@/lib/utils/admin-path";
import { DashLoading } from "@/components/ui/motion";
import { PageHead } from "@/components/partner/workspace";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { subscribeToAdminOrders } from "@/lib/data/admin-sync";
import { fetchAdminSellers } from "@/lib/sellers/client";
import type { CollectionCenterView, DeliveryTableView } from "@/lib/collection/centers";
import { FALLBACK_DEFAULTS, type DeliveryDefaults } from "@/lib/collection/fees";
import {
  buildAwaitingByState,
  buildOutstandingByState,
  type AwaitingGoods,
  type OutstandingOrder,
  type OutstandingStatus,
} from "@/lib/collection/awaiting";
import { koboToNairaInput, patchAdmin } from "@/lib/collection/admin-client";
import { WEEKDAY_NAMES } from "@/lib/collection/schedule";
import { buildSellerWhatsAppUrl } from "@/lib/utils/whatsapp";
import { WhatsAppLink } from "@/components/ui/WhatsAppLink";
import { AdminCentreBucketPanel } from "@/components/admin/AdminCentreBucketPanel";
import { isWaitingForBucket } from "@/lib/collection/schedule";
import type { Order, Seller } from "@/types/store";

type Tab = "confirm" | "submit" | "bucket";

const OUTSTANDING_LABEL: Record<OutstandingStatus, { label: string; style: string }> = {
  awaiting_payment: { label: "Awaiting payment", style: "bg-amber-50 text-amber-700 border-amber-200" },
  awaiting_packing: { label: "Awaiting packing", style: "bg-[#F7F5F2] text-[#111111] border-[#DED9D0]" },
  packed: { label: "Packed, not yet submitted", style: "bg-sky-50 text-[#184F90] border-sky-200" },
};

/** One state's collection centre: its other-state fee, goods to confirm, and orders sellers still have to bring in. */
export function AdminCollectionStatePage({ stateId }: { stateId: string }) {
  const [center, setCenter] = useState<CollectionCenterView | null>(null);
  const [allCenters, setAllCenters] = useState<CollectionCenterView[]>([]);
  const [defaults, setDefaults] = useState<DeliveryDefaults>(FALLBACK_DEFAULTS);
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedFee, setSavedFee] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("confirm");
  const [dayDraft, setDayDraft] = useState<number[] | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/collection-centers").then((res) => res.json() as Promise<Partial<DeliveryTableView> & { error?: string }>),
      fetchAdminSellers(),
    ])
      .then(([data, sellerList]) => {
        if (!data.centers || !data.defaults) throw new Error(data.error ?? "Could not load delivery fees.");
        const found = data.centers.find((c) => c.stateId === stateId) ?? null;
        setNotFound(found === null);
        setCenter(found);
        setAllCenters(data.centers);
        setDefaults(data.defaults);
        setSellers(sellerList);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load this collection centre."))
      .finally(() => setLoading(false));
  }, [stateId]);

  useEffect(() => {
    return subscribeToAdminOrders(
      (list) => setOrders(list),
      (err) => setError(err.message),
    );
  }, []);

  // Tab 1: goods the seller has already brought to this centre, waiting for 9ja Boutique Stores to confirm.
  const awaiting: AwaitingGoods[] = useMemo(
    () => (orders ? (buildAwaitingByState(orders, sellers).get(stateId) ?? []) : []),
    [orders, sellers, stateId],
  );

  // Tab 2: orders from this state's sellers that still have to be brought in, or are waiting for payment.
  const outstanding: OutstandingOrder[] = useMemo(
    () => (orders ? (buildOutstandingByState(orders, sellers).get(stateId) ?? []) : []),
    [orders, sellers, stateId],
  );

  async function saveFee() {
    if (!center) return;
    // Blank clears the override, so the default applies to this state.
    const value = draft ?? (center.deliveryFeeKobo == null ? "" : koboToNairaInput(center.deliveryFeeKobo));
    const parsed = value.trim() === "" ? null : Number(value);
    if (parsed !== null && (!Number.isFinite(parsed) || parsed < 0)) {
      setError("Enter a valid fee in naira, or leave it blank to use the default.");
      return;
    }
    setBusyId("fee");
    setError(null);
    try {
      await patchAdmin(`/api/admin/collection-centers/${encodeURIComponent(center.stateId)}`, { deliveryFeeNaira: parsed });
      setCenter({ ...center, deliveryFeeKobo: parsed === null ? null : Math.round(parsed * 100) });
      setDraft(null);
      setSavedFee(true);
      setTimeout(() => setSavedFee(false), 1800);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the fee.");
    } finally {
      setBusyId(null);
    }
  }

  async function saveDeliveryDays() {
    if (!center) return;
    const days = dayDraft ?? center.deliveryDays;
    if (days.length !== 2) {
      setError("Choose exactly two delivery days.");
      return;
    }
    setBusyId("days");
    setError(null);
    try {
      await patchAdmin(`/api/admin/collection-centers/${encodeURIComponent(center.stateId)}/delivery-days`, { days });
      setCenter({ ...center, deliveryDays: [...days].sort((a, b) => a - b) });
      setDayDraft(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the delivery days.");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmCollected(goods: AwaitingGoods) {
    const key = `${goods.orderId}:${goods.sellerId}`;
    setBusyId(key);
    setError(null);
    try {
      await patchAdmin(`/api/admin/orders/${encodeURIComponent(goods.orderId)}/collection`, { sellerId: goods.sellerId });
      // Orders are subscribed in realtime, so confirmed goods leave this list on their own.
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not confirm collection.");
    } finally {
      setBusyId(null);
    }
  }

  if (loading) return <DashLoading label="Loading collection centre" />;

  if (notFound || !center) {
    return (
      <div className="rounded-2xl border border-[#E9E5DC] bg-white p-6">
        <p className="text-sm text-[#111111]">{error ?? "This state does not have a collection centre."}</p>
        <Link href={adminPath("?tab=collection")} className="mt-4 inline-block text-sm font-semibold text-[#0F6A4B] underline underline-offset-4">
          Back to Collection Centres
        </Link>
      </div>
    );
  }

  const current = center.deliveryFeeKobo == null ? "" : koboToNairaInput(center.deliveryFeeKobo);
  const value = draft ?? current;
  const changed = value !== current;

  // Collected goods of this centre’s sellers that are not yet handed to a rider.
  const readyForBucket = (orders ?? []).reduce(
    (sum, order) =>
      sum +
      (order.sameStateDelivery
        ? 0
        : (order.sellerIds ?? []).filter((id) => sellers.some((s) => s.id === id && s.state === stateId) && isWaitingForBucket(order, id) && !order.handovers?.[id]).length),
    0,
  );

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: "confirm", label: "Admin confirmation", count: awaiting.length },
    { id: "submit", label: "Yet to submit", count: outstanding.length },
    { id: "bucket", label: "Bucket", count: readyForBucket },
  ];

  return (
    <div className="space-y-5">
      <PageHead
        title={`${center.stateName} centre`}
        subtitle={`${awaiting.length} to confirm · ${outstanding.length} yet to submit · ${readyForBucket} ready for the bus`}
        back={{ href: adminPath("?tab=collection"), label: "All centres" }}
      />

      <div className="space-y-3 rounded-2xl border border-[#E9E5DC] bg-white p-4 shadow-[0_1px_2px_rgba(17,17,17,0.04)]">
        <div>
          <h2 className="text-sm font-bold text-[#111111]">Delivery days from Lagos</h2>
          <p className="mt-0.5 text-sm text-[#6E6A63]">Choose exactly two.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {WEEKDAY_NAMES.map((name, index) => {
            const selected = (dayDraft ?? center.deliveryDays).includes(index);
            return (
              <button
                key={name}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  const current = dayDraft ?? center.deliveryDays;
                  const next = selected ? current.filter((d) => d !== index) : [...current, index];
                  setDayDraft(next.length <= 2 ? next : current);
                }}
                className={`inline-flex items-center justify-center rounded-full px-4 h-10 text-sm font-semibold transition ${
                  selected ? "bg-brand text-white" : "bg-white text-[#111111] ring-1 ring-[#DED9D0] ring-inset hover:ring-brand"
                }`}
              >
                {name.slice(0, 3)}
              </button>
            );
          })}
          <button
            type="button"
            onClick={saveDeliveryDays}
            disabled={busyId === "days" || dayDraft === null}
            className="inline-flex items-center justify-center rounded-full border border-brand px-4 h-10 text-sm font-semibold text-[#111111] transition hover:bg-brand hover:text-white disabled:opacity-40"
          >
            {busyId === "days" ? "Saving…" : "Save days"}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#E9E5DC] bg-white p-4 shadow-[0_1px_2px_rgba(17,17,17,0.04)]">
        <div className="mr-auto min-w-0">
          <h2 className="text-sm font-bold text-[#111111]">Other-state fee (₦)</h2>
          <p className="mt-0.5 text-sm text-[#6E6A63]">Leave blank to use the default of ₦{koboToNairaInput(defaults.otherStateKobo)}.</p>
        </div>
        <input
          type="number"
          min={0}
          inputMode="numeric"
          value={value}
          placeholder={koboToNairaInput(defaults.otherStateKobo)}
          aria-label={`Other-state delivery fee for ${center.stateName} in naira, blank for default`}
          onChange={(e) => setDraft(e.target.value)}
          className="h-11 w-32 rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-3.5 text-base sm:text-sm text-[#111111] focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand/15 focus:outline-none"
        />
        <button
          type="button"
          onClick={saveFee}
          disabled={busyId === "fee" || !changed}
          className="inline-flex items-center justify-center rounded-full bg-brand px-4 h-10 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-40"
        >
          {busyId === "fee" ? "Saving…" : savedFee ? "Saved" : "Save"}
        </button>
      </div>

      <div role="tablist" className="flex flex-wrap gap-1.5">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center justify-center rounded-full px-4 h-10 text-sm font-semibold transition ${
              tab === t.id ? "bg-brand text-white" : "bg-white text-[#111111] ring-1 ring-[#DED9D0] ring-inset hover:ring-brand"
            }`}
          >
            {t.label} ({t.count})
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {tab === "confirm" && (
        <div className="space-y-2">
          {orders === null && <DashLoading label="Loading goods" />}
          {orders !== null && awaiting.length === 0 && (
            <p className="rounded-2xl border border-[#E9E5DC] bg-white px-4 py-10 text-center text-sm text-[#6E6A63]">
              No goods waiting at this collection centre.
            </p>
          )}
          {awaiting.map((goods) => {
            const key = `${goods.orderId}:${goods.sellerId}`;
            return (
              <div key={key} className="flex flex-wrap items-start gap-3 rounded-2xl border border-[#E9E5DC] bg-white px-4 py-3 shadow-[0_1px_2px_rgba(17,17,17,0.04)]">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#111111]">
                    {goods.sellerName} · <span className="tabular-nums">{goods.orderCode}</span>
                  </p>
                  <ul className="mt-1 space-y-0.5 text-xs text-[#4D4942]">
                    {goods.items.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                  {goods.sellerNote && (
                    <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">
                      <span className="font-semibold">Seller note:</span> {goods.sellerNote}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => confirmCollected(goods)}
                  disabled={busyId === key}
                  className="inline-flex items-center justify-center rounded-full bg-brand px-4 h-10 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60"
                >
                  {busyId === key ? "Confirming…" : "Collected"}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {tab === "bucket" && (
        <AdminCentreBucketPanel stateId={stateId} orders={orders ?? []} sellers={sellers} centers={allCenters} />
      )}

      {tab === "submit" && (
        <div className="space-y-2">
          {orders === null && <DashLoading label="Loading orders" />}
          {orders !== null && outstanding.length === 0 && (
            <p className="rounded-2xl border border-[#E9E5DC] bg-white px-4 py-10 text-center text-sm text-[#6E6A63]">
              No sellers in this state have orders still to submit.
            </p>
          )}
          {outstanding.map((order) => {
            const badge = OUTSTANDING_LABEL[order.status];
            const whatsappHref = order.sellerWhatsApp
              ? buildSellerWhatsAppUrl({
                  sellerWhatsApp: order.sellerWhatsApp,
                  sellerName: order.sellerName,
                  orderCode: order.orderCode,
                })
              : null;
            return (
              <div
                key={`${order.orderId}:${order.sellerId}`}
                className="flex flex-wrap items-start gap-3 rounded-2xl border border-[#E9E5DC] bg-white px-4 py-3 shadow-[0_1px_2px_rgba(17,17,17,0.04)]"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#111111]">
                    {order.sellerName} · <span className="tabular-nums">{order.orderCode}</span>
                  </p>
                  <span className={`mt-1 inline-block rounded-full border px-2.5 py-1 text-xs font-semibold ${badge.style}`}>
                    {badge.label}
                  </span>
                  <ul className="mt-1.5 space-y-0.5 text-xs text-[#4D4942]">
                    {order.items.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>
                <WhatsAppLink href={whatsappHref} label={`WhatsApp ${order.sellerName}`} />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
