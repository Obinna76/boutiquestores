"use client";

import { useMemo, useState } from "react";
import type { CollectionCenterView } from "@/lib/collection/centers";
import { bucketKeyFor, isWaitingForBucket, lagosDateKey } from "@/lib/collection/schedule";
import { postAdmin } from "@/lib/collection/admin-client";
import { stateName } from "@/lib/constants/nigeria-states";
import type { Order, Seller } from "@/types/store";

interface CentrePackage {
  orderId: string;
  orderCode: string;
  sellerId: string;
  sellerName: string;
  buyerName: string;
  items: string[];
}

interface CentreBucket {
  key: string;
  destState: string;
  date: string;
  waiting: CentrePackage[];
}

interface HandedPackage extends CentrePackage {
  destState: string;
  bucketDate: string;
  company: string;
  waybillNumber?: string;
  riderName?: string;
  riderPhone?: string;
}

/** Collection centre: collected goods grouped by destination state and delivery day, handed to the bus company. */
export function AdminCentreBucketPanel({
  stateId,
  orders,
  sellers,
  centers,
  handoverPath = "/api/admin/collection-buckets/handover",
  onHandedOver,
}: {
  stateId: string;
  orders: Order[];
  sellers: Pick<Seller, "id" | "state" | "businessName">[];
  centers: Pick<CollectionCenterView, "stateId" | "deliveryDays">[];
  /** Where the bus-company hand-over is posted. Officers use their own route. */
  handoverPath?: string;
  /** Called after a hand-over is saved, for pages whose orders do not update by themselves. */
  onHandedOver?: () => void;
}) {
  const [drafts, setDrafts] = useState<Record<string, { company: string; waybill: string }>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showHanded, setShowHanded] = useState(false);

  const sellerName = useMemo(() => new Map(sellers.map((s) => [s.id, s.businessName])), [sellers]);

  const { buckets, handed } = useMemo(() => {
    const now = new Date();
    const centreSellers = new Set(sellers.filter((s) => s.state === stateId).map((s) => s.id));
    const daysOf = new Map(centers.map((c) => [c.stateId, c.deliveryDays]));
    const map = new Map<string, CentreBucket>();
    const handedList: HandedPackage[] = [];

    for (const order of orders) {
      if (!order.deliveryState || order.sameStateDelivery) continue;
      for (const sellerId of order.sellerIds ?? []) {
        if (!centreSellers.has(sellerId)) continue;
        const base: CentrePackage = {
          orderId: order.id,
          orderCode: order.orderCode,
          sellerId,
          sellerName: sellerName.get(sellerId) ?? "Seller",
          buyerName: order.customer.fullName,
          items: order.items.filter((i) => i.sellerId === sellerId).map((i) => `${i.quantity} × ${i.name}`),
        };
        const handover = order.handovers?.[sellerId];
        if (handover) {
          handedList.push({
            ...base,
            destState: handover.destinationState,
            bucketDate: handover.bucketDate,
            company: handover.company,
            waybillNumber: handover.waybillNumber,
            riderName: handover.riderName,
            riderPhone: handover.riderPhone,
          });
          continue;
        }
        if (!isWaitingForBucket(order, sellerId)) continue;
        const date = bucketKeyFor(order, sellerId, daysOf.get(order.deliveryState) ?? [], now);
        if (!date) continue;
        const key = `${order.deliveryState}|${date}`;
        const bucket = map.get(key) ?? { key, destState: order.deliveryState, date, waiting: [] };
        bucket.waiting.push(base);
        map.set(key, bucket);
      }
    }
    return {
      buckets: [...map.values()].sort((a, b) => a.date.localeCompare(b.date)),
      handed: handedList.sort((a, b) => a.bucketDate.localeCompare(b.bucketDate)),
    };
  }, [orders, sellers, centers, stateId, sellerName]);

  function draftFor(key: string) {
    return drafts[key] ?? { company: "", waybill: "" };
  }

  function updateDraft(key: string, patch: Partial<{ company: string; waybill: string }>) {
    setDrafts((prev) => ({ ...prev, [key]: { ...draftFor(key), ...patch } }));
  }

  async function handOver(bucket: CentreBucket) {
    const draft = draftFor(bucket.key);
    setBusy(bucket.key);
    setError(null);
    setNotice(null);
    try {
      const result = await postAdmin<{ handed: number }>(handoverPath, {
        originStateId: stateId,
        destState: bucket.destState,
        bucketDate: bucket.date,
        company: draft.company,
        waybillNumber: draft.waybill,
      });
      setNotice(`${result.handed} package${result.handed === 1 ? "" : "s"} handed to ${draft.company.trim()}. Riders in ${stateName(bucket.destState)} can now accept them.`);
      onHandedOver?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not hand the bucket over.");
    } finally {
      setBusy(null);
    }
  }

  const today = lagosDateKey(new Date());

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-[#6E6A63]">
          {buckets.reduce((n, b) => n + b.waiting.length, 0)} waiting to hand over · {handed.length} handed
        </p>
        <button
          type="button"
          onClick={() => setShowHanded((v) => !v)}
          aria-pressed={showHanded}
          className={`h-10 rounded-full border px-4 text-sm font-semibold transition ${
            showHanded ? "border-brand bg-brand text-white" : "border-[#DED9D0] bg-white text-[#111111] hover:border-brand"
          }`}
        >
          {showHanded ? "Back to waiting" : "Already handed over"}
        </button>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </p>
      )}

      {showHanded && (
        <div className="divide-y divide-[#E9E5DC] rounded-2xl border border-[#E9E5DC] bg-white">
          {handed.length === 0 && <p className="px-4 py-6 text-center text-sm text-[#6E6A63]">Nothing has been handed over yet.</p>}
          {handed.map((pkg) => (
            <div key={`${pkg.orderId}:${pkg.sellerId}`} className="space-y-1 px-4 py-3.5 text-sm">
              <p className="font-semibold text-[#111111]">
                {pkg.orderCode} • {pkg.sellerName} • {pkg.buyerName}
              </p>
              <p className="text-[#6E6A63]">
                To {stateName(pkg.destState)} · {pkg.company}
                {pkg.waybillNumber ? ` · Waybill ${pkg.waybillNumber}` : ""}
              </p>
              <p className={pkg.riderName ? "font-semibold text-[#184F90]" : "text-[#6E6A63]"}>
                {pkg.riderName
                  ? `Accepted by ${pkg.riderName}${pkg.riderPhone ? ` · ${pkg.riderPhone}` : ""}`
                  : "Not yet accepted by a rider"}
              </p>
            </div>
          ))}
        </div>
      )}

      {!showHanded && buckets.length === 0 && (
        <p className="rounded-2xl bg-[#EFFAF5] px-4 py-8 text-center text-sm text-[#5D5952]">
          No collected goods are waiting for a bus at this centre.
        </p>
      )}

      {!showHanded &&
        buckets.map((bucket) => {
          const draft = draftFor(bucket.key);
          const ready = draft.company.trim() !== "";
          const label = new Date(`${bucket.date}T12:00:00Z`).toLocaleDateString("en-GB", {
            weekday: "long",
            day: "numeric",
            month: "short",
            timeZone: "UTC",
          });
          return (
            <section key={bucket.key} className="space-y-3 rounded-2xl border border-[#E9E5DC] bg-white p-4">
              <header>
                <h2 className="font-sans text-base font-bold text-[#111111]">
                  To {stateName(bucket.destState)} · {label}
                  {bucket.date === today && <span className="ml-2 text-[11px] font-semibold text-emerald-700">Today</span>}
                </h2>
                <p className="text-sm text-[#6E6A63]">
                  {bucket.waiting.length} package{bucket.waiting.length === 1 ? "" : "s"}
                </p>
              </header>

              <ul className="divide-y divide-[#E9E5DC] text-sm">
                {bucket.waiting.map((pkg) => (
                  <li key={`${pkg.orderId}:${pkg.sellerId}`} className="py-2.5 text-[#111111]">
                    <span className="font-semibold">{pkg.orderCode}</span> · {pkg.sellerName} · for {pkg.buyerName}
                  </li>
                ))}
              </ul>

              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  value={draft.company}
                  onChange={(e) => updateDraft(bucket.key, { company: e.target.value })}
                  placeholder="Bus / transport company *"
                  aria-label="Bus or transport company"
                  className="h-11 min-w-0 rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-4 text-base sm:text-sm text-[#111111] focus:border-[#0F7A56] focus:bg-white focus:ring-2 focus:ring-[#0F7A56]/20 focus:outline-none"
                />
                <input
                  value={draft.waybill}
                  onChange={(e) => updateDraft(bucket.key, { waybill: e.target.value })}
                  placeholder="Waybill number (optional)"
                  aria-label="Waybill number"
                  className="h-11 min-w-0 rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-4 text-base sm:text-sm text-[#111111] focus:border-[#0F7A56] focus:bg-white focus:ring-2 focus:ring-[#0F7A56]/20 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handOver(bucket)}
                  disabled={!ready || busy !== null}
                  className="h-11 rounded-full bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-40 sm:col-span-2"
                >
                  {busy === bucket.key ? "Handing over…" : "Hand to bus company"}
                </button>
              </div>
            </section>
          );
        })}
    </div>
  );
}
