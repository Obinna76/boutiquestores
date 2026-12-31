"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, MapPin, Search } from "lucide-react";
import { DashMotion, FadeSection } from "@/components/ui/motion";
import { usePublishBadge } from "@/lib/store/workspace-badges";
import { useAccountStore } from "@/lib/store/account-store";
import { confirmOfficerCollected, fetchOfficerCentre } from "@/lib/officers/client";
import type { OfficerCentreData } from "@/lib/officers/centre-data";
import { buildAwaitingByState, buildOutstandingByState, type AwaitingGoods, type OutstandingOrder } from "@/lib/collection/awaiting";
import { bucketKeyFor, isWaitingForBucket } from "@/lib/collection/schedule";
import { stateName } from "@/lib/constants/nigeria-states";
import { buildSellerWhatsAppUrl } from "@/lib/utils/whatsapp";
import { WhatsAppLink } from "@/components/ui/WhatsAppLink";
import { AdminCentreBucketPanel } from "@/components/admin/AdminCentreBucketPanel";
import {
  Card,
  Empty,
  LoadProblem,
  MessagePanel,
  PageHead,
  Pill,
  Toast,
  WorkspaceSkeleton,
  primaryButton,
} from "@/components/partner/workspace";
import { CentreOverview, OUTSTANDING_STATUS, type NextBus } from "@/components/collection/CentreOverview";
import type { Order, Seller } from "@/types/store";
import { BusinessAuthCard } from "@/components/partner/BusinessAuthCard";

/** Search appears once a list is long enough to need it. */
const SEARCH_FROM = 6;

function matches(query: string, ...fields: string[]): boolean {
  const q = query.trim().toLowerCase();
  return !q || fields.some((field) => field.toLowerCase().includes(q));
}

/**
 * One state's collection centre, for its officer: goods to confirm, what sellers still owe, and buckets to hand to the bus company.
 * Only this state's data is loaded; the server refuses anything else.
 */
export function OfficerCentrePage({ stateSlug }: { stateSlug: string }) {
  const status = useAccountStore((s) => s.status);
  const [data, setData] = useState<OfficerCentreData | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const tabParam = useSearchParams().get("tab");
  const tab = tabParam === "confirm" || tabParam === "submit" || tabParam === "bucket" ? tabParam : "overview";
  const closeToast = useCallback(() => {
    setError(null);
    setNotice(null);
  }, []);

  const load = useCallback(async () => {
    setData(await fetchOfficerCentre());
  }, []);

  // Load once signed in, then refresh every 30 seconds (officers have no live subscription).
  useEffect(() => {
    if (status !== "signed_in") return;
    let active = true;
    const refresh = () => {
      fetchOfficerCentre()
        .then((centre) => {
          if (!active) return;
          setData(centre);
          setLoadError(null);
        })
        .catch((err: unknown) => {
          if (active) setLoadError(err instanceof Error ? err.message : "Could not load your collection centre.");
        })
        .finally(() => {
          if (active) setLoaded(true);
        });
    };
    refresh();
    const id = setInterval(refresh, 30000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [status]);

  const sellers = useMemo(() => (data?.sellers ?? []) as unknown as Seller[], [data]);
  const orders = useMemo(() => (data?.orders ?? []) as unknown as Order[], [data]);

  const awaiting: AwaitingGoods[] = useMemo(
    () => (data ? (buildAwaitingByState(orders, sellers).get(stateSlug) ?? []) : []),
    [data, orders, sellers, stateSlug],
  );
  const outstanding: OutstandingOrder[] = useMemo(
    () => (data ? (buildOutstandingByState(orders, sellers).get(stateSlug) ?? []) : []),
    [data, orders, sellers, stateSlug],
  );
  // Confirmed goods grouped by destination and travel day, the soonest bus first. Matches the groups on the Bus page.
  const { buses, readyForBucket, handedOver } = useMemo(() => {
    const now = new Date();
    const centreSellers = new Set(sellers.map((s) => s.id));
    const daysOf = new Map((data?.centres ?? []).map((c) => [c.stateId, c.deliveryDays]));
    const groups = new Map<string, NextBus>();
    let ready = 0;
    let handed = 0;
    for (const order of orders) {
      if (order.sameStateDelivery) continue;
      for (const id of order.sellerIds ?? []) {
        if (!centreSellers.has(id)) continue;
        if (order.handovers?.[id]) {
          handed += 1;
          continue;
        }
        if (!isWaitingForBucket(order, id)) continue;
        ready += 1;
        const destination = order.deliveryState ?? "";
        const date = bucketKeyFor(order, id, daysOf.get(destination) ?? [], now);
        const key = `${destination}|${date ?? ""}`;
        const group = groups.get(key) ?? { key, destination: stateName(destination) || "No destination", date, parcels: 0 };
        group.parcels += 1;
        groups.set(key, group);
      }
    }
    return {
      buses: [...groups.values()].sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999")),
      readyForBucket: ready,
      handedOver: handed,
    };
  }, [data, orders, sellers]);

  async function confirm(goods: AwaitingGoods) {
    const key = `${goods.orderId}:${goods.sellerId}`;
    setBusy(key);
    setError(null);
    setNotice(null);
    try {
      await confirmOfficerCollected(goods.orderId, goods.sellerId);
      setNotice(`${goods.orderCode} from ${goods.sellerName} is confirmed at the centre.`);
      await load().catch(() => setError("Confirmed, but the list did not refresh. Reload the page."));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not confirm these goods.");
    } finally {
      setBusy(null);
    }
  }

  usePublishBadge("confirm", awaiting.length);
  usePublishBadge("bucket", readyForBucket);

  if (status === "signed_out") return <BusinessAuthCard businessType="collection officer" />;
  if (!loaded) return <WorkspaceSkeleton label="Loading your collection centre" />;
  // A failed background refresh keeps the centre on screen; only the first load shows the problem.
  if (!data) return <LoadProblem message={loadError ?? "Could not load your collection centre."} />;

  if (data.state !== stateSlug) {
    return (
      <MessagePanel icon={MapPin} title="This is not your centre" text={`You are the collection officer for ${stateName(data.state)}.`}>
        <Link href={`/collect/${data.state}`} className={primaryButton}>
          Open my centre
        </Link>
      </MessagePanel>
    );
  }

  const shownAwaiting = awaiting.filter((g) => matches(query, g.orderCode, g.sellerName));
  const shownOutstanding = outstanding.filter((o) => matches(query, o.orderCode, o.sellerName));

  return (
    <DashMotion>
      <FadeSection key={tab}>
        {tab === "overview" && (
          <CentreOverview
            home={`/collect/${stateSlug}`}
            stateName={data.stateName}
            sellers={sellers}
            awaiting={awaiting}
            outstanding={outstanding}
            readyForBucket={readyForBucket}
            buses={buses}
            handedOver={handedOver}
          />
        )}

        {tab === "confirm" && (
          <div className="space-y-5">
            <PageHead title="Confirm goods" subtitle="Check each parcel against its order, then confirm it arrived." />
            {awaiting.length >= SEARCH_FROM && <SearchBox value={query} onChange={setQuery} />}
            {shownAwaiting.length === 0 ? (
              <Card>
                <Empty
                  icon={awaiting.length === 0 ? CheckCircle2 : Search}
                  title={awaiting.length === 0 ? "Nothing to confirm" : "No match"}
                  text={awaiting.length === 0 ? "Parcels that sellers bring in show here." : "Check the order code or the seller's name."}
                />
              </Card>
            ) : (
              <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {shownAwaiting.map((g) => {
                  const key = `${g.orderId}:${g.sellerId}`;
                  return (
                    <li key={key} className="min-w-0">
                      <Card className="flex h-full flex-col justify-between gap-4">
                        <div>
                          <h2 className="font-sans text-base font-bold">{g.orderCode}</h2>
                          <p className="mt-0.5 text-sm text-[#5D5952]">{g.sellerName}</p>
                          <ItemList items={g.items} />
                          {g.sellerNote && <p className="mt-3 rounded-xl bg-[#FFF9EA] px-3 py-2.5 text-sm text-[#5C3A00]">Seller&apos;s note: {g.sellerNote}</p>}
                        </div>
                        <button type="button" onClick={() => void confirm(g)} disabled={busy !== null} className={`${primaryButton} w-full`}>
                          {busy === key ? "Confirming…" : "Confirm arrival"}
                        </button>
                      </Card>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {tab === "submit" && (
          <div className="space-y-5">
            <PageHead title="Expected from sellers" subtitle="Orders that sellers in your state still have to bring in." />
            {outstanding.length >= SEARCH_FROM && <SearchBox value={query} onChange={setQuery} />}
            {shownOutstanding.length === 0 ? (
              <Card>
                <Empty
                  icon={outstanding.length === 0 ? CheckCircle2 : Search}
                  title={outstanding.length === 0 ? "Nothing outstanding" : "No match"}
                  text={outstanding.length === 0 ? "Every seller in your state has brought in their goods." : "Check the order code or the seller's name."}
                />
              </Card>
            ) : (
              <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {shownOutstanding.map((o) => (
                  <li key={`${o.orderId}:${o.sellerId}`} className="min-w-0">
                    <Card className="flex h-full flex-col justify-between gap-4">
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <h2 className="min-w-0 font-sans text-base font-bold break-words">{o.orderCode}</h2>
                          <Pill tone={OUTSTANDING_STATUS[o.status].tone}>{OUTSTANDING_STATUS[o.status].label}</Pill>
                        </div>
                        <p className="mt-0.5 text-sm text-[#5D5952]">{o.sellerName}</p>
                        <ItemList items={o.items} />
                      </div>
                      <WhatsAppLink
                        large
                        href={buildSellerWhatsAppUrl({ sellerWhatsApp: o.sellerWhatsApp ?? "", sellerName: o.sellerName, orderCode: o.orderCode })}
                        label="Message seller"
                      />
                    </Card>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {tab === "bucket" && (
          <div className="space-y-5">
            <PageHead title="Bus hand-over" subtitle="Confirmed goods, grouped by destination and travel day." />
            <AdminCentreBucketPanel
              stateId={stateSlug}
              orders={orders}
              sellers={sellers}
              centers={data.centres}
              handoverPath="/api/officer/handover"
              onHandedOver={() => void load().catch(() => undefined)}
            />
          </div>
        )}
      </FadeSection>
      <Toast error={error} notice={notice} onClose={closeToast} />
    </DashMotion>
  );
}

function ItemList({ items }: { items: string[] }) {
  return (
    <ul className="mt-3 space-y-1 text-sm">
      {items.map((item, i) => (
        <li key={`${item}-${i}`}>{item}</li>
      ))}
    </ul>
  );
}

function SearchBox({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <div className="relative max-w-md">
      <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#6E6A63]" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Order code or seller"
        aria-label="Search by order code or seller"
        className="h-12 w-full rounded-full border border-[#DED9D0] bg-white pr-4 pl-11 text-base focus:border-brand focus:ring-2 focus:ring-brand/15 focus:outline-none sm:text-sm"
      />
    </div>
  );
}
