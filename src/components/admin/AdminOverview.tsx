"use client";

import { adminPath } from "@/lib/utils/admin-path";
import Image from "next/image";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Bike,
  Boxes,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  MessagesSquare,
  Package,
  Plus,
  Search,
  Truck,
  type LucideIcon,
} from "lucide-react";
import { useAdminCounts } from "@/components/admin/admin-counts";
import { AdminOrderList } from "@/components/admin/AdminOrderList";
import { adminHref, type AdminTab } from "@/components/admin/AdminNav";
import { SectionLink } from "@/components/partner/WorkspaceNav";
import { Card, Empty, Metric, PageHead, Pill, greeting, primaryButton } from "@/components/partner/workspace";
import { AnimatedNumber, SegmentBar, TrendChart, formatNairaCompact, type Segment } from "@/components/ui/dashboard-charts";
import { Skeleton } from "@/components/ui/motion";
import { STORE_INFO } from "@/lib/constants/store";
import { findStuckOrders } from "@/lib/tracking/stuck-orders";
import { getProductTotalStock } from "@/lib/utils/catalog";
import { formatNaira } from "@/lib/utils/currency";
import type { Order, Product } from "@/types/store";

interface AdminOverviewProps {
  products: Product[];
  orders: Order[];
  /** False until the first orders snapshot arrives. Order-based figures show placeholders until then. */
  ordersLoaded: boolean;
}

type Period = "today" | "7d" | "30d" | "12m";

const PERIODS: { id: Period; label: string; title: string }[] = [
  { id: "today", label: "Today", title: "Sales today" },
  { id: "7d", label: "7 days", title: "Sales, last 7 days" },
  { id: "30d", label: "30 days", title: "Sales, last 30 days" },
  { id: "12m", label: "12 months", title: "Sales, last 12 months" },
];

const RECENT = 6;
const FEATURED = 8;

interface SalesBucket {
  label: string;
  kobo: number;
  paidKobo: number;
  orders: number;
}

/** Groups non-cancelled orders into the hours, days or months of the chosen period. */
function buildSalesBuckets(orders: Order[], period: Period): SalesBucket[] {
  const now = new Date();
  const starts: Date[] = [];
  if (period === "today") {
    for (let h = 0; h < 24; h += 3) starts.push(new Date(now.getFullYear(), now.getMonth(), now.getDate(), h));
  } else if (period === "12m") {
    for (let m = 11; m >= 0; m -= 1) starts.push(new Date(now.getFullYear(), now.getMonth() - m, 1));
  } else {
    const days = period === "7d" ? 7 : 30;
    for (let d = days - 1; d >= 0; d -= 1) starts.push(new Date(now.getFullYear(), now.getMonth(), now.getDate() - d));
  }

  const format: Intl.DateTimeFormatOptions =
    period === "today"
      ? { hour: "numeric" }
      : period === "7d"
        ? { weekday: "short" }
        : period === "30d"
          ? { day: "numeric", month: "short" }
          : { month: "short" };
  const buckets = starts.map((start) => ({ label: start.toLocaleString("en-NG", format), kobo: 0, paidKobo: 0, orders: 0 }));

  for (const order of orders) {
    if (order.trackingStatus === "cancelled") continue;
    const time = new Date(order.createdAt).getTime();
    const index = starts.findLastIndex((start) => start.getTime() <= time);
    if (index < 0) continue;
    buckets[index].kobo += order.totalKobo;
    buckets[index].orders += 1;
    if (order.paymentStatus === "paid") buckets[index].paidKobo += order.totalKobo;
  }
  return buckets;
}

/** Order stages from new to finished. New is amber because it is waiting; the rest darken as they progress. */
const STAGE_COLORS = ["#E0A526", "#8CCBB2", "#2F9C76", "#0B3D2E"] as const;

/** Counts orders by where they are now. Cancelled orders are left out. */
function buildPipeline(orders: Order[]): Segment[] {
  const counts = { placed: 0, preparing: 0, moving: 0, done: 0 };
  for (const { trackingStatus } of orders) {
    if (trackingStatus === "cancelled") continue;
    if (trackingStatus === "order_placed") counts.placed += 1;
    else if (trackingStatus === "payment_confirmed" || trackingStatus === "packed") counts.preparing += 1;
    else if (trackingStatus === "delivered" || trackingStatus === "picked_up") counts.done += 1;
    else counts.moving += 1;
  }
  return [
    { label: "New", value: counts.placed, color: STAGE_COLORS[0] },
    { label: "Preparing", value: counts.preparing, color: STAGE_COLORS[1] },
    { label: "On the way or ready", value: counts.moving, color: STAGE_COLORS[2] },
    { label: "Completed", value: counts.done, color: STAGE_COLORS[3] },
  ];
}

/** Decisions only the admin can make, one row each. */
function ReviewRow({ tab, icon: Icon, label, count }: { tab: AdminTab; icon: LucideIcon; label: string; count: number }) {
  return (
    <li>
      <SectionLink
        href={adminHref(tab)}
        className="flex min-h-12 items-center gap-3 rounded-xl px-2 py-2 text-sm font-semibold transition-colors hover:bg-[#FAF8F5] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
      >
        <Icon className={`h-[18px] w-[18px] shrink-0 ${count > 0 ? "text-[#B26A00]" : "text-[#0F7A56]"}`} aria-hidden />
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {count > 0 ? <Pill tone="todo">{count}</Pill> : <span className="text-xs font-medium text-[#6E6A63]">None</span>}
        <ChevronRight className="h-4 w-4 shrink-0 text-[#9E9990]" aria-hidden />
      </SectionLink>
    </li>
  );
}

/** Admin home: what is waiting first, then sales, then orders and stock. */
export function AdminOverview({ products, orders, ordersLoaded }: AdminOverviewProps) {
  const counts = useAdminCounts();
  const [period, setPeriod] = useState<Period>("30d");
  const [search, setSearch] = useState("");
  const [now] = useState(() => Date.now());

  const totalStockUnits = useMemo(() => products.reduce((sum, p) => sum + getProductTotalStock(p), 0), [products]);
  const paidCount = useMemo(() => orders.filter((o) => o.paymentStatus === "paid").length, [orders]);
  const unpaidCount = useMemo(
    () => orders.filter((o) => ["awaiting_transfer", "pending", "pay_on_pickup", "pay_on_delivery"].includes(o.paymentStatus)).length,
    [orders],
  );
  const stuckCount = useMemo(() => findStuckOrders(orders, now).length, [orders, now]);

  const buckets = useMemo(() => buildSalesBuckets(orders, period), [orders, period]);
  const periodKobo = buckets.reduce((sum, b) => sum + b.kobo, 0);
  const periodPaidKobo = buckets.reduce((sum, b) => sum + b.paidKobo, 0);
  const periodOrders = buckets.reduce((sum, b) => sum + b.orders, 0);
  const pipeline = useMemo(() => buildPipeline(orders), [orders]);

  const recent = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matches = q
      ? orders.filter((o) => [o.orderCode, o.customer.fullName, ...o.items.map((item) => item.name)].some((text) => text.toLowerCase().includes(q)))
      : orders;
    return matches.slice(0, RECENT);
  }, [orders, search]);

  const featured = useMemo(() => {
    const picked = products.filter((p) => p.featured || p.isNewArrival);
    return (picked.length > 0 ? picked : products).slice(0, FEATURED);
  }, [products]);

  /** A waiting count, or a dash until the orders have loaded. */
  const waiting = (count: number | undefined) => (ordersLoaded ? (count ?? 0) : "—");

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHead
        eyebrow={greeting()}
        title={STORE_INFO.name}
        action={
          <SectionLink href={adminPath("?tab=products&add=1")} className={primaryButton}>
            <Plus className="h-4 w-4" aria-hidden />
            Add product
          </SectionLink>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Metric label="Payments" value={waiting(counts.confirm_payment)} hint={counts.confirm_payment ? "To confirm" : "All confirmed"} icon={CreditCard} href={adminHref("confirm_payment")} attention={!!counts.confirm_payment} />
        <Metric label="At a centre" value={waiting(counts.collection)} hint={counts.collection ? "Goods to confirm" : "Nothing to confirm"} icon={Boxes} href={adminHref("collection")} attention={!!counts.collection} />
        <Metric label="For delivery" value={waiting(counts.ready_delivery)} hint={counts.ready_delivery ? "Packages waiting" : "Nothing waiting"} icon={Truck} href={adminHref("ready_delivery")} attention={!!counts.ready_delivery} />
        <Metric label="Live support" value={counts.support ?? 0} hint={counts.support ? "Customers waiting" : "Nobody waiting"} icon={MessagesSquare} href={adminHref("support")} attention={!!counts.support} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="flex flex-col justify-between gap-8 rounded-2xl bg-brand p-5 text-white sm:p-6">
          <div>
            <h2 className="text-sm font-medium tracking-normal text-white/80">{PERIODS.find((p) => p.id === period)?.title}</h2>
            <p className="mt-1 font-sans text-4xl font-extrabold tracking-tight break-words">
              {ordersLoaded ? <AnimatedNumber value={periodKobo} format={formatNaira} /> : "—"}
            </p>
            <p className="mt-1 text-sm text-white/75">Cancelled orders are left out</p>
          </div>
          <dl className="space-y-2.5 border-t border-white/15 pt-4 text-sm">
            {[
              ["Orders", periodOrders],
              ["Paid", formatNaira(periodPaidKobo)],
              ["Not paid yet", formatNaira(periodKobo - periodPaidKobo)],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-3">
                <dt className="text-white/75">{label}</dt>
                <dd className="font-semibold tabular-nums">{ordersLoaded ? value : "—"}</dd>
              </div>
            ))}
          </dl>
        </section>

        <Card className="lg:col-span-2">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-sans text-base font-bold">Sales over time</h2>
            <div role="group" aria-label="Sales period" className="flex rounded-full bg-[#F4F1EC] p-1">
              {PERIODS.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={period === id}
                  onClick={() => setPeriod(id)}
                  className={`h-9 rounded-full px-3 text-[13px] font-semibold whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-brand sm:px-3.5 ${
                    period === id ? "bg-brand text-white" : "text-[#5D5952] hover:text-[#111111]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          {ordersLoaded ? (
            <TrendChart
              key={period}
              points={buckets.map((b) => ({ label: b.label, value: b.kobo, detail: `${b.orders} ${b.orders === 1 ? "order" : "orders"}` }))}
              ariaLabel="Sales over time"
              formatValue={formatNaira}
              formatTick={formatNairaCompact}
            />
          ) : (
            <div role="status" aria-label="Loading sales">
              <Skeleton className="h-52 w-full" />
            </div>
          )}
        </Card>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
            <h2 className="font-sans text-base font-bold">Recent orders</h2>
            <SectionLink href={adminHref("orders")} className="-my-2 inline-flex h-10 items-center gap-0.5 rounded-full text-sm font-semibold text-[#0F6A4B] hover:text-brand focus-visible:outline-2 focus-visible:outline-brand sm:order-last">
              All orders
              <ChevronRight className="h-4 w-4" aria-hidden />
            </SectionLink>
            <div className="relative w-full sm:ml-auto sm:w-60">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6E6A63]" aria-hidden />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Code, name or item"
                aria-label="Find an order"
                className="h-10 w-full rounded-full border border-[#DED9D0] bg-white pr-3 pl-10 text-base focus:border-brand focus:ring-2 focus:ring-brand/15 focus:outline-none sm:text-sm"
              />
            </div>
          </div>
          {!ordersLoaded ? (
            <div className="space-y-3" role="status" aria-label="Loading orders">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : recent.length > 0 ? (
            <AdminOrderList orders={recent} />
          ) : orders.length === 0 ? (
            <Empty icon={ClipboardList} title="No orders yet" text="New orders appear here as soon as they are placed." />
          ) : (
            <Empty icon={Search} title="No matching orders" text="Try another code, name or item." />
          )}
        </Card>

        <div className="grid gap-4">
          <Card title="To review">
            <ul className="-mx-2">
              <ReviewRow tab="products" icon={Package} label="Seller products" count={counts.products ?? 0} />
              <ReviewRow tab="riders" icon={Bike} label="Rider applications" count={counts.riders ?? 0} />
              <ReviewRow tab="officers" icon={ClipboardCheck} label="Officer applications" count={counts.officers ?? 0} />
              <ReviewRow tab="stuck" icon={AlertTriangle} label="Stuck orders" count={stuckCount} />
            </ul>
          </Card>

          <Card title="Order progress">
            {ordersLoaded ? (
              <>
                <SegmentBar segments={pipeline} emptyText="No orders yet." />
                <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-[#F0EDE7] pt-4 text-sm">
                  <div>
                    <dt className="text-[#6E6A63]">Paid orders</dt>
                    <dd className="mt-0.5 font-bold tabular-nums">{paidCount}</dd>
                  </div>
                  <div>
                    <dt className="text-[#6E6A63]">Not paid yet</dt>
                    <dd className="mt-0.5 font-bold tabular-nums">{unpaidCount}</dd>
                  </div>
                </dl>
              </>
            ) : (
              <Skeleton className="h-44 w-full" />
            )}
          </Card>
        </div>
      </div>

      {featured.length > 0 && (
        <Card title="Featured products" link={{ href: adminHref("products"), label: "All products" }}>
          <p className="-mt-2 mb-4 text-sm text-[#6E6A63]">
            {products.length} {products.length === 1 ? "product" : "products"} in the catalogue, {totalStockUnits.toLocaleString("en-NG")} units in stock
          </p>
          <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-5 sm:px-5">
            {featured.map((product) => (
              <li key={product.id} className="w-36 shrink-0 snap-start scroll-ml-4 sm:w-40">
                <span className="relative block aspect-[4/5] overflow-hidden rounded-xl bg-[#EFEDE8]">
                  <Image src={product.images[0]?.url || "/images/placeholder-product.svg"} alt="" fill sizes="160px" className="object-cover" />
                </span>
                <span className="mt-2 block truncate text-sm font-semibold">{product.name}</span>
                <span className="block text-sm text-[#5D5952] tabular-nums">{formatNaira(product.priceKobo)}</span>
                <span className="block text-xs text-[#6E6A63]">{getProductTotalStock(product)} in stock</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
