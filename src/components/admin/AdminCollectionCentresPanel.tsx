"use client";

import { adminPath } from "@/lib/utils/admin-path";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Boxes, ChevronRight, Clock } from "lucide-react";
import { PageHead } from "@/components/partner/workspace";
import { CountPills, DashStat } from "@/components/ui/dashboard-cards";
import { DashLoading, Stagger, StaggerItem } from "@/components/ui/motion";
import { fetchAdminSellers } from "@/lib/sellers/client";
import type { CollectionCenterView, DeliveryTableView } from "@/lib/collection/centers";
import { FALLBACK_DEFAULTS, type DeliveryDefaults } from "@/lib/collection/fees";
import { buildAwaitingByState, buildOutstandingByState } from "@/lib/collection/awaiting";
import { koboToNairaInput, patchAdmin } from "@/lib/collection/admin-client";
import type { Order, Seller } from "@/types/store";

/** Lists every state's collection centre with its awaiting count, and sets the default delivery fees. */
export function AdminCollectionCentresPanel({ orders }: { orders: Order[] }) {
  const [centers, setCenters] = useState<CollectionCenterView[]>([]);
  const [defaults, setDefaults] = useState<DeliveryDefaults>(FALLBACK_DEFAULTS);
  const [defaultDrafts, setDefaultDrafts] = useState<{ same: string; other: string } | null>(null);
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savedDefaults, setSavedDefaults] = useState(false);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    Promise.all([
      fetch("/api/collection-centers").then((res) => res.json() as Promise<Partial<DeliveryTableView> & { error?: string }>),
      fetchAdminSellers(),
    ])
      .then(([data, sellerList]) => {
        if (!data.centers || !data.defaults) throw new Error(data.error ?? "Could not load delivery fees.");
        setCenters(data.centers);
        setDefaults(data.defaults);
        setSellers(sellerList);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load delivery fees."))
      .finally(() => setLoading(false));
  }, []);

  const awaitingByState = useMemo(() => buildAwaitingByState(orders, sellers), [orders, sellers]);
  const outstandingByState = useMemo(() => buildOutstandingByState(orders, sellers), [orders, sellers]);

  // States with the most active work come first: total of awaiting + yet to submit, then awaiting, then name.
  const visible = useMemo(() => {
    const awaitingOf = (stateId: string) => awaitingByState.get(stateId)?.length ?? 0;
    const outstandingOf = (stateId: string) => outstandingByState.get(stateId)?.length ?? 0;
    return centers
      .filter((c) => c.stateName.toLowerCase().includes(query.trim().toLowerCase()))
      .sort(
        (a, b) =>
          awaitingOf(b.stateId) + outstandingOf(b.stateId) - (awaitingOf(a.stateId) + outstandingOf(a.stateId)) ||
          awaitingOf(b.stateId) - awaitingOf(a.stateId) ||
          a.stateName.localeCompare(b.stateName),
      );
  }, [centers, query, awaitingByState, outstandingByState]);

  const awaitingTotal = [...awaitingByState.values()].reduce((sum, list) => sum + list.length, 0);
  const outstandingTotal = [...outstandingByState.values()].reduce((sum, list) => sum + list.length, 0);

  const sameDraft = defaultDrafts?.same ?? koboToNairaInput(defaults.sameStateKobo);
  const otherDraft = defaultDrafts?.other ?? koboToNairaInput(defaults.otherStateKobo);
  const defaultsChanged =
    defaultDrafts !== null &&
    (defaultDrafts.same !== koboToNairaInput(defaults.sameStateKobo) ||
      defaultDrafts.other !== koboToNairaInput(defaults.otherStateKobo));

  async function saveDefaults() {
    const same = Number(sameDraft);
    const other = Number(otherDraft);
    if (!Number.isFinite(same) || !Number.isFinite(other) || same < 0 || other < 0) {
      setError("Enter valid default fees in naira.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await patchAdmin("/api/admin/delivery-defaults", { sameStateNaira: same, otherStateNaira: other });
      setDefaults({ sameStateKobo: Math.round(same * 100), otherStateKobo: Math.round(other * 100) });
      setDefaultDrafts(null);
      setSavedDefaults(true);
      setTimeout(() => setSavedDefaults(false), 1800);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the default fees.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHead title="Collection centres" subtitle={<>Orders from a seller in the buyer&apos;s own state pay the same-state fee. Other orders pay the other-state fee, unless a state has its own fee.</>} />

      <Stagger className="grid grid-cols-2 gap-3">
        <StaggerItem className="h-full">
          <DashStat label="To confirm" value={loading ? "—" : awaitingTotal} hint="Goods brought to a centre" icon={Boxes} tone="attention" />
        </StaggerItem>
        <StaggerItem className="h-full">
          <DashStat label="Yet to submit" value={loading ? "—" : outstandingTotal} hint="Sellers still to bring goods" icon={Clock} tone="plain" />
        </StaggerItem>
      </Stagger>

      <div className="rounded-2xl border border-[#E9E5DC] bg-white p-4 shadow-[0_1px_2px_rgba(17,17,17,0.04)]">
        <p className="text-sm font-semibold text-[#111111]">Default fees</p>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <label className="text-sm text-[#6E6A63]">
            Same state (₦)
            <input
              type="number"
              min={0}
              inputMode="numeric"
              value={sameDraft}
              onChange={(e) => setDefaultDrafts({ same: e.target.value, other: otherDraft })}
              className="mt-1 block h-11 w-32 rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-3.5 text-base sm:text-sm text-[#111111] focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand/15 focus:outline-none"
            />
          </label>
          <label className="text-sm text-[#6E6A63]">
            Other states (₦)
            <input
              type="number"
              min={0}
              inputMode="numeric"
              value={otherDraft}
              onChange={(e) => setDefaultDrafts({ same: sameDraft, other: e.target.value })}
              className="mt-1 block h-11 w-32 rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-3.5 text-base sm:text-sm text-[#111111] focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand/15 focus:outline-none"
            />
          </label>
          <button
            type="button"
            onClick={saveDefaults}
            disabled={!defaultsChanged || busy}
            className="inline-flex items-center justify-center rounded-full bg-brand px-4 h-10 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-40"
          >
            {busy ? "Saving…" : savedDefaults ? "Saved" : "Save defaults"}
          </button>
        </div>
      </div>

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
          const awaitingCount = awaitingByState.get(center.stateId)?.length ?? 0;
          const yetToSubmitCount = outstandingByState.get(center.stateId)?.length ?? 0;
          return (
            <Link
              key={center.stateId}
              href={adminPath(`/collection/${center.stateId}`)}
              className="flex items-center gap-3 px-4 py-3 transition hover:bg-[#F6FAF8]"
            >
              <span className="flex-1 text-sm font-semibold text-[#111111]">{center.stateName}</span>
              <CountPills
                items={[
                  { count: awaitingCount, label: "to confirm", tone: "amber" },
                  { count: yetToSubmitCount, label: "yet to submit", tone: "blue" },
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
