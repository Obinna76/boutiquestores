"use client";

import { adminPath } from "@/lib/utils/admin-path";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Bike, Boxes, ChevronRight, Truck } from "lucide-react";
import { PageHead } from "@/components/partner/workspace";
import { CountPills, DashStat } from "@/components/ui/dashboard-cards";
import { DashLoading, Stagger, StaggerItem } from "@/components/ui/motion";
import type { CollectionCenterView, DeliveryTableView } from "@/lib/collection/centers";
import { countDeliveryByState } from "@/lib/collection/waiting";
import type { Order } from "@/types/store";

/** Lists every state with its packages in transit and out for delivery, counted by order. */
export function AdminReadyForDeliveryPanel({ orders }: { orders: Order[] }) {
  const [centers, setCenters] = useState<CollectionCenterView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    fetch("/api/collection-centers")
      .then((res) => res.json() as Promise<Partial<DeliveryTableView> & { error?: string }>)
      .then((data) => {
        if (!data.centers) throw new Error(data.error ?? "Could not load states.");
        setCenters(data.centers);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load states."))
      .finally(() => setLoading(false));
  }, []);

  const deliveryByState = useMemo(() => countDeliveryByState(orders), [orders]);

  // States with the most active work come first: total of in transit + out for delivery, then name.
  const visible = useMemo(() => {
    const activeOf = (stateId: string) => {
      const c = deliveryByState.get(stateId);
      return (c?.waiting ?? 0) + (c?.inTransit ?? 0) + (c?.outForDelivery ?? 0);
    };
    return centers
      .filter((c) => c.stateName.toLowerCase().includes(query.trim().toLowerCase()))
      .sort((a, b) => activeOf(b.stateId) - activeOf(a.stateId) || a.stateName.localeCompare(b.stateName));
  }, [centers, query, deliveryByState]);

  const totals = [...deliveryByState.values()].reduce(
    (sum, c) => ({ waiting: sum.waiting + c.waiting, inTransit: sum.inTransit + c.inTransit, out: sum.out + c.outForDelivery }),
    { waiting: 0, inTransit: 0, out: 0 },
  );

  return (
    <div className="space-y-5">
      <PageHead title="Ready for delivery" subtitle="Packages collected from collection centres, sent to transport by delivery day. Open a state to manage its buckets." />

      <Stagger className="grid grid-cols-3 gap-3">
        <StaggerItem className="h-full">
          <DashStat label="Waiting" value={totals.waiting} hint="For a delivery day" icon={Boxes} tone="attention" compact />
        </StaggerItem>
        <StaggerItem className="h-full">
          <DashStat label="In transit" value={totals.inTransit} hint="With transport" icon={Truck} tone="plain" compact />
        </StaggerItem>
        <StaggerItem className="h-full">
          <DashStat label="Out for delivery" value={totals.out} hint="With a rider" icon={Bike} tone="plain" compact />
        </StaggerItem>
      </Stagger>

      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search state"
        aria-label="Search state"
        className="h-11 w-full sm:max-w-xs rounded-xl border border-[#DED9D0] bg-white px-3.5 text-base sm:text-sm text-[#111111] focus:border-brand focus:outline-none"
      />

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {loading && <DashLoading label="Loading states" />}

      <div className="divide-y divide-[#E9E5DC] rounded-2xl border border-[#E9E5DC] bg-white shadow-[0_1px_2px_rgba(17,17,17,0.04)]">
        {visible.map((center) => {
          const inTransitCount = deliveryByState.get(center.stateId)?.inTransit ?? 0;
          const outCount = deliveryByState.get(center.stateId)?.outForDelivery ?? 0;
          const waitingCount = deliveryByState.get(center.stateId)?.waiting ?? 0;
          return (
            <Link
              key={center.stateId}
              href={adminPath(`/delivery/${center.stateId}`)}
              className="flex items-center gap-3 px-4 py-3 transition hover:bg-[#F6FAF8]"
            >
              <span className="flex-1 text-sm font-semibold text-[#111111]">{center.stateName}</span>
              <CountPills
                items={[
                  { count: waitingCount, label: "waiting", tone: "amber" },
                  { count: inTransitCount, label: "in transit", tone: "blue" },
                  { count: outCount, label: "out for delivery", tone: "green" },
                ]}
              />
              <ChevronRight className="h-4 w-4 text-[#6E6A63]" />
            </Link>
          );
        })}
        {!loading && visible.length === 0 && (
          <p className="px-4 py-6 text-center text-sm text-[#6E6A63]">No state matches your search.</p>
        )}
      </div>
    </div>
  );
}
