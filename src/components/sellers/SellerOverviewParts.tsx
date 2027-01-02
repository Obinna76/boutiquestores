"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Check, CheckCircle2, ChevronDown, ChevronRight, Clock, Plus } from "lucide-react";
import { Card, Pill, formatWhen } from "@/components/partner/workspace";
import { DutyCard, StageStrip, limeButton, type Stage } from "@/components/partner/duty";
import { SectionLink } from "@/components/partner/WorkspaceNav";
import { AnimatedNumber, TrendChart, formatNairaCompact } from "@/components/ui/dashboard-charts";
import { sellerOrderGroup, sellerOrderShortStatus, type SellerOrderGroup } from "@/lib/sellers/order-view";
import type { SellerOrderView } from "@/lib/sellers/seller-orders";
import { formatNaira } from "@/lib/utils/currency";

/** The sections of the seller home page. */

const ORDERS = "/sell/dashboard?tab=orders";
const ADD_PRODUCT = "/sell/products/new";
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";
const HOUR = 3_600_000;
const URGENT_HOURS = 12;
const WORKLIST_SIZE = 3;

/** Small product photo used in every list on the page. */
export function Thumb({ src }: { src?: string }) {
  return (
    <span className="relative h-14 w-12 shrink-0 overflow-hidden rounded-lg bg-[#EFEDE8]">
      {src && <Image src={src} alt="" fill sizes="48px" className="object-cover" />}
    </span>
  );
}

function timeLeft(deadline: string, now: number): { text: string; urgent: boolean } | null {
  const ms = new Date(deadline).getTime() - now;
  if (Number.isNaN(ms)) return null;
  if (ms <= 0) return { text: "Past deadline", urgent: true };
  const hours = Math.floor(ms / HOUR);
  if (hours < 1) return { text: "Under 1 hour left", urgent: true };
  if (hours < 48) return { text: `${hours} ${hours === 1 ? "hour" : "hours"} left`, urgent: hours < URGENT_HOURS };
  return { text: `${Math.floor(hours / 24)} days left`, urgent: false };
}

/** The page's main action. Sits on the green cards. */
function AddProductLink() {
  return (
    <SectionLink href={ADD_PRODUCT} className={limeButton}>
      <Plus className="h-4 w-4" aria-hidden />
      Add product
    </SectionLink>
  );
}

/** Orders waiting for the seller, the closest deadline first. */
export function Worklist({ orders }: { orders: SellerOrderView[] }) {
  const [now] = useState(() => Date.now());
  const sorted = useMemo(
    () => [...orders].sort((a, b) => (a.deliveryDeadline ?? "9999").localeCompare(b.deliveryDeadline ?? "9999")),
    [orders],
  );

  if (orders.length === 0) {
    return (
      <p className="flex items-center gap-2.5 rounded-2xl bg-[#E6F3EC] px-4 py-3.5 text-sm font-medium text-[#0B5A40] sm:px-5">
        <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden />
        All caught up. No orders are waiting for you.
      </p>
    );
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-brand bg-white">
      <div className="flex items-center justify-between gap-3 bg-lime px-4 py-3 text-brand sm:px-5">
        <h2 className="font-sans text-base font-bold">
          {orders.length} {orders.length === 1 ? "order needs" : "orders need"} you
        </h2>
        {orders.length > WORKLIST_SIZE && (
          <SectionLink href={`${ORDERS}&show=todo`} className={`-my-2 inline-flex h-10 items-center gap-0.5 rounded-full text-sm font-semibold ${FOCUS}`}>
            See all
            <ChevronRight className="h-4 w-4" aria-hidden />
          </SectionLink>
        )}
      </div>
      <ul className="divide-y divide-[#F0EDE7]">
        {sorted.slice(0, WORKLIST_SIZE).map((order) => {
          const [first] = order.items;
          const pieces = order.items.reduce((sum, item) => sum + item.quantity, 0);
          const left = order.deliveryDeadline ? timeLeft(order.deliveryDeadline, now) : null;
          return (
            <li key={order.id}>
              <Link
                href={`/sell/orders/${encodeURIComponent(order.id)}`}
                className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-[#FAF8F5] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand sm:px-5"
              >
                <Thumb src={first?.imageUrl} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-[#111111]">{first?.name ?? "Order"}</span>
                  <span className="mt-0.5 block truncate text-xs text-[#6E6A63]">
                    {pieces} {pieces === 1 ? "item" : "items"} · {order.orderCode}
                  </span>
                  {left && order.deliveryDeadline && (
                    <span
                      title={`Deliver by ${formatWhen(order.deliveryDeadline)}`}
                      className={`mt-1 flex items-center gap-1 text-xs font-semibold ${left.urgent ? "text-rose-700" : "text-[#4D4942]"}`}
                    >
                      <Clock className="h-3.5 w-3.5" aria-hidden />
                      {left.text}
                    </span>
                  )}
                </span>
                <Pill tone="todo">{sellerOrderShortStatus(order).label}</Pill>
                <ChevronRight className="hidden h-4 w-4 shrink-0 text-[#9E9990] sm:block" aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

interface EarningsPanelProps {
  salesKobo: number;
  earningsKobo: number;
  commissionPercent: number;
  paidOrders: number;
  /** The seller's shop photo, shown darkened behind the total. */
  photoUrl?: string;
}

/** What the seller keeps from all paid orders, and how it splits with the commission. */
export function EarningsPanel({ salesKobo, earningsKobo, commissionPercent, paidOrders, photoUrl }: EarningsPanelProps) {
  return (
    <DutyCard
      photoUrl={photoUrl}
      actions={<AddProductLink />}
      detailsLabel="Earnings breakdown"
      details={
        <>
          <div aria-hidden className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-white/15">
            {salesKobo > 0 && (
              <>
                <span className="bg-lime" style={{ width: `${100 - commissionPercent}%` }} />
                <span className="flex-1 bg-white/45" />
              </>
            )}
          </div>
          <dl className="mt-4 space-y-2.5 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="flex items-center gap-2 text-white/80">
                <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-lime" />
                You keep ({100 - commissionPercent}%)
              </dt>
              <dd className="font-semibold tabular-nums">{formatNaira(earningsKobo)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="flex items-center gap-2 text-white/80">
                <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-white/45" />
                Commission ({commissionPercent}%)
              </dt>
              <dd className="font-semibold tabular-nums">{formatNaira(salesKobo - earningsKobo)}</dd>
            </div>
            <div className="flex justify-between gap-3 border-t border-white/15 pt-2.5">
              <dt className="text-white/80">Total sales</dt>
              <dd className="font-semibold tabular-nums">{formatNaira(salesKobo)}</dd>
            </div>
          </dl>
        </>
      }
    >
      <h2 className="text-sm font-medium tracking-normal text-white/90">Your earnings</h2>
      <p className="mt-1 font-sans text-4xl font-extrabold tracking-tight break-words">
        <AnimatedNumber value={earningsKobo} format={formatNaira} />
      </p>
      <p className="mt-1 text-sm text-white/90">
        From {paidOrders} paid {paidOrders === 1 ? "order" : "orders"}
      </p>
    </DutyCard>
  );
}

const PERIODS = [7, 30] as const;

/** Daily sales, with the total compared to the same number of days before. */
export function SalesPanel({ sales }: { sales: SellerOrderView[] }) {
  const [days, setDays] = useState<(typeof PERIODS)[number]>(7);
  // Phones show the total only, until the chart is asked for.
  const [chart, setChart] = useState(false);

  const { points, total, before } = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const buckets = Array.from({ length: days }, (_, i) => {
      const day = new Date(today);
      day.setDate(today.getDate() - (days - 1 - i));
      const label = day.toLocaleDateString("en-GB", days === 7 ? { weekday: "short" } : { day: "numeric", month: "short" });
      return { label, value: 0, orders: 0 };
    });
    let earlier = 0;
    for (const order of sales) {
      const created = new Date(order.createdAt);
      created.setHours(0, 0, 0, 0);
      const age = Math.round((today.getTime() - created.getTime()) / (24 * HOUR));
      if (age >= 0 && age < days) {
        buckets[days - 1 - age].value += order.itemsSubtotalKobo;
        buckets[days - 1 - age].orders += 1;
      } else if (age >= days && age < days * 2) {
        earlier += order.itemsSubtotalKobo;
      }
    }
    return {
      points: buckets.map((b) => ({ label: b.label, value: b.value, detail: `${b.orders} ${b.orders === 1 ? "order" : "orders"}` })),
      total: buckets.reduce((sum, b) => sum + b.value, 0),
      before: earlier,
    };
  }, [sales, days]);

  const change = before > 0 ? Math.round(((total - before) / before) * 100) : null;
  const Arrow = change !== null && change < 0 ? ArrowDownRight : ArrowUpRight;

  return (
    <Card className="lg:col-span-3">
      <div className="flex flex-wrap items-start justify-between gap-3 sm:mb-5">
        <div>
          <h2 className="text-sm font-medium tracking-normal text-[#5D5952]">Sales</h2>
          <p className="font-sans text-2xl font-extrabold tracking-tight tabular-nums">{formatNaira(total)}</p>
          {change !== null && (
            <p className={`mt-0.5 flex items-center gap-1 text-xs font-semibold ${change < 0 ? "text-[#8A5200]" : "text-[#0F6A4B]"}`}>
              {change !== 0 && <Arrow className="h-3.5 w-3.5" aria-hidden />}
              {change === 0 ? "Same as" : `${Math.abs(change)}% ${change < 0 ? "less than" : "more than"}`} the {days} days before
            </p>
          )}
        </div>
        <div role="group" aria-label="Sales period" className="flex rounded-full bg-[#F1EEE8] p-1">
          {PERIODS.map((period) => (
            <button
              key={period}
              type="button"
              aria-pressed={days === period}
              onClick={() => setDays(period)}
              className={`h-9 rounded-full px-3.5 text-sm font-semibold transition ${FOCUS} ${days === period ? "bg-white text-[#111111] shadow-sm" : "text-[#5D5952] hover:text-[#111111]"}`}
            >
              {period} days
            </button>
          ))}
        </div>
      </div>
      <button
        type="button"
        onClick={() => setChart((v) => !v)}
        aria-expanded={chart}
        className={`mt-2 flex h-11 w-full items-center justify-center gap-1 rounded-full text-sm font-semibold text-[#0F6A4B] sm:hidden ${FOCUS}`}
      >
        {chart ? "Hide chart" : "Show chart"}
        <ChevronDown className={`h-4 w-4 transition-transform ${chart ? "rotate-180" : ""}`} aria-hidden />
      </button>
      <div className={chart ? "max-sm:mt-3" : "max-sm:hidden"}>
        <TrendChart key={days} points={points} ariaLabel={`Sales for the last ${days} days`} formatValue={formatNaira} formatTick={formatNairaCompact} />
      </div>
    </Card>
  );
}

/** Where every order is now, in the order they happen. Each stage opens its list. */
export function OrderStages({ orders }: { orders: SellerOrderView[] }) {
  const stage = (id: SellerOrderGroup, label: string, tone: Stage["tone"]): Stage => ({
    label,
    tone,
    href: `${ORDERS}&show=${id}`,
    count: orders.filter((o) => sellerOrderGroup(o) === id).length,
  });
  return (
    <StageStrip
      label="Orders by stage"
      stages={[stage("unpaid", "Awaiting payment", "waiting"), stage("todo", "To do", "todo"), stage("moving", "On the way", "moving"), stage("done", "Finished", "done")]}
    />
  );
}

/** Replaces the money and order sections until the first order comes in. */
export function FirstSaleSteps({ added, live }: { added: boolean; live: boolean }) {
  const steps = [
    { title: "Add your first product", text: "Clear photos, a price and the sizes you have.", done: added },
    { title: "Get it approved", text: "The store checks each product before buyers can see it.", done: live },
    { title: "Share your shop link", text: "Send it on WhatsApp or put it in your Instagram bio.", done: false },
  ];
  const current = steps.findIndex((step) => !step.done);
  return (
    <section className="rounded-2xl bg-brand p-5 text-white sm:p-7">
      <h2 className="font-sans text-xl font-extrabold sm:text-2xl">Get your first sale</h2>
      <p className="mt-1 text-sm text-white/80">Your earnings and orders show here once a buyer pays.</p>
      <ol className="mt-6 space-y-5">
        {steps.map((step, i) => (
          <li key={step.title} className="flex gap-3.5">
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${step.done ? "bg-white/15 text-lime" : i === current ? "bg-lime text-brand" : "border border-white/40 text-white"}`}
            >
              {step.done ? <Check className="h-4 w-4" aria-hidden /> : i + 1}
              {step.done && <span className="sr-only">Done</span>}
            </span>
            <span>
              <span className="block text-sm font-semibold">{step.title}</span>
              <span className="mt-0.5 block text-sm text-white/80">{step.text}</span>
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-6">
        <AddProductLink />
      </div>
    </section>
  );
}
