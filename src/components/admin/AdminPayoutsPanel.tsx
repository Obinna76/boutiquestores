"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, Bike, CheckCircle2, Clock, RefreshCw, Store } from "lucide-react";
import { PageHead } from "@/components/partner/workspace";
import { DashEmpty, DashStat } from "@/components/ui/dashboard-cards";
import { Skeleton, Stagger, StaggerItem } from "@/components/ui/motion";
import { PayoutStatusPill } from "@/components/ui/PayoutStatusPill";
import { fetchAdminPayouts, retryAdminPayout } from "@/lib/payouts/client";
import { type Payout, type PayoutStatus } from "@/lib/payouts/types";

type Filter = "all" | "attention" | PayoutStatus;

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: "all", label: "All" },
  { id: "attention", label: "Needs attention" },
  { id: "held", label: "On hold" },
  { id: "no_bank", label: "Waiting for account" },
  { id: "failed", label: "Failed" },
  { id: "processing", label: "Processing" },
  { id: "paid", label: "Paid" },
];

function matchesFilter(payout: Payout, filter: Filter): boolean {
  if (filter === "all") return true;
  if (filter === "attention") return payout.status === "held" || payout.status === "failed" || payout.status === "no_bank";
  return payout.status === filter;
}

function naira(kobo: number): string {
  return `₦${(kobo / 100).toLocaleString("en-NG", { minimumFractionDigits: kobo % 100 === 0 ? 0 : 2, maximumFractionDigits: 2 })}`;
}

/** Admin: every automatic payout, with a retry for any that did not go out. */
export function AdminPayoutsPanel() {
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>("all");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Load once on mount. Reading the list is a network call, not a synchronous state change.
  useEffect(() => {
    let active = true;
    fetchAdminPayouts()
      .then((list) => {
        if (active) setPayouts(list);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load payouts.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function reload(): Promise<void> {
    try {
      setPayouts(await fetchAdminPayouts());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load payouts.");
    }
  }

  async function retry(payout: Payout) {
    setBusy(payout.id);
    setError(null);
    setNotice(null);
    try {
      await retryAdminPayout(payout.id);
      setNotice(`Sent again: ${payout.payeeName} (${payout.orderCode}).`);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not retry this payout.");
    } finally {
      setBusy(null);
    }
  }

  const visible = useMemo(() => payouts.filter((p) => matchesFilter(p, filter)), [payouts, filter]);

  const totals = useMemo(() => {
    const paid = payouts.filter((p) => p.status === "paid").reduce((sum, p) => sum + p.amountKobo, 0);
    const waiting = payouts.filter((p) => p.status !== "paid").reduce((sum, p) => sum + p.amountKobo, 0);
    return { paid, waiting };
  }, [payouts]);

  const attentionCount = payouts.filter((p) => matchesFilter(p, "attention")).length;
  const failedToLoad = !loading && !!error && payouts.length === 0;
  const ready = !loading && !failedToLoad;
  // Whole naira while counting up; the exact amount, kobo included, once it lands.
  const countTo = (target: number) => (n: number) => naira(n === target ? n : Math.round(n / 100) * 100);

  return (
    <div className="space-y-5">
      <PageHead title="Payouts" subtitle="Paid automatically when a customer confirms receipt, or after the 3-day window. Held payouts of ₦300,000 or more need your release here." />

      <Stagger className="grid grid-cols-2 gap-3 sm:grid-cols-3 max-sm:[&>*:last-child]:col-span-2">
        <StaggerItem className="h-full">
          <DashStat
            label="Paid out"
            value={ready ? totals.paid : "—"}
            format={countTo(totals.paid)}
            hint="Sent to sellers and riders"
            icon={CheckCircle2}
            tone="plain"
            selected={filter === "paid"}
            onClick={() => setFilter(filter === "paid" ? "all" : "paid")}
          />
        </StaggerItem>
        <StaggerItem className="h-full">
          <DashStat label="Not yet paid" value={ready ? totals.waiting : "—"} format={countTo(totals.waiting)} hint="Everything still to go out" icon={Clock} tone="plain" />
        </StaggerItem>
        <StaggerItem className="h-full">
          <DashStat
            label="Needs attention"
            value={ready ? attentionCount : "—"}
            hint="On hold, failed or no account"
            icon={AlertCircle}
            tone="attention"
            selected={filter === "attention"}
            onClick={() => setFilter(filter === "attention" ? "all" : "attention")}
          />
        </StaggerItem>
      </Stagger>

      <div role="group" aria-label="Filter payouts" className="flex flex-wrap gap-2">
        {FILTERS.map((item) => {
          const active = filter === item.id;
          const count = payouts.filter((p) => matchesFilter(p, item.id)).length;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(item.id)}
              className={`inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition ${
                active ? "bg-brand text-white" : "bg-white text-[#111111] ring-1 ring-[#DED9D0] ring-inset hover:ring-brand"
              }`}
            >
              {item.label}
              {count > 0 && <span className={active ? "text-lime" : "text-[#6E6A63]"}>{count}</span>}
            </button>
          );
        })}
      </div>

      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}

      {loading ? (
        <div className="space-y-3" role="status" aria-label="Loading payouts">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : failedToLoad ? null : visible.length === 0 ? (
        <DashEmpty text={payouts.length === 0 ? "No payouts yet. They appear here when orders complete." : "No payouts match this filter."} />
      ) : (
        <ul className="divide-y divide-[#F0EDE7] overflow-hidden rounded-2xl border border-[#E9E5DC] bg-white shadow-[0_1px_2px_rgba(17,17,17,0.04)]">
          {visible.map((payout) => {
            const canRetry = payout.status !== "paid" && payout.status !== "processing";
            const isSeller = payout.type === "seller";
            const PayeeIcon = isSeller ? Store : Bike;
            return (
              <li key={payout.id} className="flex flex-col gap-3 p-4 transition hover:bg-[#FAF8F5] sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div className="flex min-w-0 items-start gap-3">
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${isSeller ? "bg-[#F6F4FD] text-[#4A3AA7]" : "bg-[#F1F7FE] text-[#184F90]"}`}>
                    <PayeeIcon className="h-5 w-5" aria-hidden />
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-semibold break-words text-[#111111]">{payout.payeeName}</p>
                    <p className="text-sm text-[#6E6A63]">
                      {isSeller ? "Seller" : "Rider"} · Order {payout.orderCode}
                      {payout.attempts > 0 && ` · ${payout.attempts} ${payout.attempts === 1 ? "attempt" : "attempts"}`}
                    </p>
                    {payout.reason && <p className="text-sm text-[#4D4942]">{payout.reason}</p>}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3 sm:shrink-0 sm:justify-end">
                  <div className="mr-auto sm:mr-0 sm:text-right">
                    <p className="font-sans text-base font-extrabold text-[#111111] tabular-nums">{naira(payout.amountKobo)}</p>
                    {payout.feeKobo > 0 && <p className="text-xs text-[#6E6A63]">after {naira(payout.feeKobo)} transfer fee</p>}
                  </div>
                  <PayoutStatusPill status={payout.status} />
                  {canRetry && (
                    <button
                      type="button"
                      onClick={() => retry(payout)}
                      disabled={busy === payout.id}
                      className="inline-flex h-10 items-center gap-1.5 rounded-full bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-50"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${busy === payout.id ? "motion-safe:animate-spin" : ""}`} aria-hidden />
                      {busy === payout.id ? "Sending…" : payout.status === "held" ? "Release & send" : "Retry"}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
