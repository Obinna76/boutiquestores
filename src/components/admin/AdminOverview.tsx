"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import {
  Boxes,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Package,
  Search,
} from "lucide-react";
import { formatNaira } from "@/lib/utils/currency";
import { getProductTotalStock } from "@/lib/utils/catalog";
import { formatTrackingDate } from "@/lib/tracking/tracking-service";
import { motion } from "motion/react";
import { DashStat } from "@/components/ui/dashboard-cards";
import {
  AnimatedNumber,
  CHART_COLORS,
  SegmentBar,
  TrendChart,
  formatNairaCompact,
  type Segment,
} from "@/components/ui/dashboard-charts";
import { Skeleton, Stagger, StaggerItem } from "@/components/ui/motion";
import type { Order, PaymentMethod, Product } from "@/types/store";

interface AdminOverviewProps {
  products: Product[];
  orders: Order[];
  /** False until the first orders snapshot arrives. Order-based figures show placeholders until then. */
  ordersLoaded: boolean;
  onManageOrder: (orderId: string) => void;
  onGoToOrders: () => void;
}

type Period = "today" | "7d" | "30d" | "12m";

const PERIODS: { id: Period; label: string; title: string }[] = [
  { id: "today", label: "Today", title: "Today" },
  { id: "7d", label: "7 days", title: "Last 7 days" },
  { id: "30d", label: "30 days", title: "Last 30 days" },
  { id: "12m", label: "12 months", title: "Last 12 months" },
];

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
    { label: "New", value: counts.placed, color: CHART_COLORS[0] },
    { label: "Preparing", value: counts.preparing, color: CHART_COLORS[1] },
    { label: "On the way or ready for pickup", value: counts.moving, color: CHART_COLORS[2] },
    { label: "Completed", value: counts.done, color: CHART_COLORS[3] },
  ];
}

const CHANNEL_BADGE: Record<PaymentMethod, { label: string; style: string }> = {
  paystack: {
    label: "Paystack",
    style: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  bank_transfer: {
    label: "Transfer",
    style: "bg-amber-50 text-amber-700 border-amber-200",
  },
  pay_on_delivery: {
    label: "On Delivery",
    style: "bg-sky-50 text-sky-700 border-sky-200",
  },
  pay_on_pickup: {
    label: "Pickup",
    style: "bg-[#F7F5F2] text-[#111111] border-[#DED9D0]",
  },
};

export function AdminOverview({
  products,
  orders,
  ordersLoaded,
  onManageOrder,
  onGoToOrders,
}: AdminOverviewProps) {
  const [timeframe, setTimeframe] = useState<Period>("30d");
  const [txSearch, setTxSearch] = useState("");
  const [spotlightIndex, setSpotlightIndex] = useState(0);

  const totalStockUnits = useMemo(
    () => products.reduce((sum, p) => sum + getProductTotalStock(p), 0),
    [products],
  );

  const paidOrders = useMemo(
    () => orders.filter((o) => o.paymentStatus === "paid"),
    [orders],
  );

  const pendingOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.paymentStatus === "awaiting_transfer" ||
          o.paymentStatus === "pending" ||
          o.paymentStatus === "pay_on_pickup" ||
          o.paymentStatus === "pay_on_delivery",
      ),
    [orders],
  );

  const buckets = useMemo(() => buildSalesBuckets(orders, timeframe), [orders, timeframe]);
  const periodKobo = buckets.reduce((sum, b) => sum + b.kobo, 0);
  const periodPaidKobo = buckets.reduce((sum, b) => sum + b.paidKobo, 0);
  const periodOrders = buckets.reduce((sum, b) => sum + b.orders, 0);
  const pipeline = useMemo(() => buildPipeline(orders), [orders]);

  const filteredOrders = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    if (!q) return orders.slice(0, 6);
    return orders
      .filter(
        (o) =>
          o.orderCode.toLowerCase().includes(q) ||
          o.customer.fullName.toLowerCase().includes(q) ||
          o.items.some((item) => item.name.toLowerCase().includes(q)),
      )
      .slice(0, 6);
  }, [orders, txSearch]);

  const featuredProducts = useMemo(
    () => products.filter((p) => p.featured || p.isNewArrival),
    [products],
  );
  const spotlightList = featuredProducts.length > 0 ? featuredProducts : products;
  const currentSpotlight =
    spotlightList[spotlightIndex % Math.max(1, spotlightList.length)];

  return (
    <div className="space-y-6">
      <Stagger className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StaggerItem className="h-full">
          <DashStat label="Paid orders" value={ordersLoaded ? paidOrders.length : "—"} hint="Payment confirmed" icon={CheckCircle2} tone="green" />
        </StaggerItem>
        <StaggerItem className="h-full">
          <DashStat
            label="Not paid yet"
            value={ordersLoaded ? pendingOrders.length : "—"}
            hint="Includes pay on delivery and pickup"
            icon={Clock}
            tone="amber"
            onClick={onGoToOrders}
          />
        </StaggerItem>
        <StaggerItem className="h-full">
          <DashStat label="Products" value={products.length} hint="In the catalog" icon={Package} tone="blue" />
        </StaggerItem>
        <StaggerItem className="h-full">
          <DashStat label="Units in stock" value={totalStockUnits} hint="All sizes and colours" icon={Boxes} tone="violet" />
        </StaggerItem>
      </Stagger>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="min-w-0 rounded-2xl border border-[#ECE8E1] bg-surface p-5 sm:p-6 lg:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="font-sans text-base font-bold text-[#111111]">Sales</h2>
              <p className="mt-0.5 text-xs text-[#6E6A63]">
                {PERIODS.find((p) => p.id === timeframe)?.title}, cancelled orders excluded
              </p>
            </div>
            <div role="group" aria-label="Sales period" className="flex rounded-xl bg-[#F4F1EC] p-1">
              {PERIODS.map((period) => {
                const active = timeframe === period.id;
                return (
                  <button
                    key={period.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTimeframe(period.id)}
                    className={`relative rounded-lg px-2.5 py-1.5 text-xs font-semibold transition sm:px-3 ${active ? "text-white" : "text-[#5D5952] hover:text-[#111111]"}`}
                  >
                    {active && <motion.span layoutId="sales-period-pill" aria-hidden className="absolute inset-0 rounded-lg bg-brand" />}
                    <span className="relative">{period.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {ordersLoaded ? (
            <>
              <p className="mt-5 font-sans text-3xl font-extrabold tracking-tight text-[#111111] sm:text-4xl">
                <AnimatedNumber value={periodKobo} format={formatNaira} />
              </p>
              <p className="mt-1 mb-6 text-xs text-[#5D5952]">
                {periodOrders} {periodOrders === 1 ? "order" : "orders"} · <span className="font-semibold text-emerald-700">{formatNaira(periodPaidKobo)} paid</span>
              </p>
              <TrendChart
                key={timeframe}
                points={buckets.map((b) => ({ label: b.label, value: b.kobo, detail: `${b.orders} ${b.orders === 1 ? "order" : "orders"}` }))}
                ariaLabel="Sales over time"
                formatValue={formatNaira}
                formatTick={formatNairaCompact}
              />
            </>
          ) : (
            <div className="mt-5 space-y-4" aria-label="Loading sales">
              <Skeleton className="h-10 w-48" />
              <Skeleton className="h-52 w-full" />
            </div>
          )}
        </section>

        <section className="min-w-0 rounded-2xl border border-[#ECE8E1] bg-surface p-5 sm:p-6 lg:col-span-4">
          <h2 className="font-sans text-base font-bold text-[#111111]">Order progress</h2>
          <p className="mt-0.5 mb-5 text-xs text-[#6E6A63]">Where all orders are now</p>
          {ordersLoaded ? <SegmentBar segments={pipeline} emptyText="No orders yet." /> : <Skeleton className="h-44 w-full" />}
        </section>
      </div>

      {/* Bottom Row: Recent Orders Table + Top Product Spotlight Card */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Recent Orders */}
        <div className="min-w-0 rounded-2xl border border-[#ECE8E1] bg-surface p-6 lg:col-span-8">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <h2 className="font-sans text-base font-bold text-[#111111]">
              Recent orders
            </h2>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#6E6A63]" />
                <input
                  type="search"
                  value={txSearch}
                  onChange={(e) => setTxSearch(e.target.value)}
                  placeholder="Search order..."
                  className="h-9 w-44 rounded-lg border border-[#DED9D0] bg-[#F7F5F2] pr-3 pl-8 text-xs text-[#111111] placeholder:text-[#6E6A63] focus:border-[#0F7A56] focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={onGoToOrders}
                className="h-9 rounded-lg border border-[#DED9D0] px-3 text-xs font-semibold text-[#111111] transition hover:border-[#0F7A56]"
              >
                View All
              </button>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#ECE8E1] text-[#6E6A63]">
                  <th className="py-2.5 font-medium">Order ID</th>
                  <th className="py-2.5 font-medium">Customer / Item</th>
                  <th className="py-2.5 font-medium">Date</th>
                  <th className="py-2.5 font-medium">Total</th>
                  <th className="py-2.5 font-medium">Method</th>
                  <th className="py-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE8E1]">
                {!ordersLoaded && (
                  <tr>
                    <td colSpan={6} className="py-4">
                      <div className="space-y-3" aria-label="Loading orders">
                        <Skeleton className="h-10 w-full" />
                        <Skeleton className="h-10 w-full" />
                        <Skeleton className="h-10 w-3/4" />
                      </div>
                    </td>
                  </tr>
                )}
                {ordersLoaded && filteredOrders.map((order) => {
                  const badge = CHANNEL_BADGE[order.paymentMethod];
                  return (
                    <tr
                      key={order.id}
                      className="transition hover:bg-[#F7F5F2]/70"
                    >
                      <td className="py-3 font-mono font-semibold text-[#111111]">
                        {order.orderCode}
                      </td>
                      <td className="py-3">
                        <p className="font-semibold text-[#111111]">
                          {order.customer.fullName}
                        </p>
                        <p className="truncate text-[11px] text-[#6E6A63]">
                          {order.items[0]?.name}
                          {order.items.length > 1
                            ? ` +${order.items.length - 1} more`
                            : ""}
                        </p>
                      </td>
                      <td className="py-3 text-[#6E6A63]">
                        {formatTrackingDate(order.createdAt)}
                      </td>
                      <td className="py-3 font-semibold text-[#111111]">
                        {formatNaira(order.totalKobo)}
                      </td>
                      <td className="py-3">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.style}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onManageOrder(order.id)}
                          className="font-semibold text-[#111111] underline-offset-4 hover:underline"
                        >
                          Track / Edit
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Featured product */}
        {currentSpotlight && (
          <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-[#CBE9DD] bg-[#EFFAF5] p-6 lg:col-span-4">
            <div>
              <h3 className="mt-1 font-sans text-lg font-extrabold text-[#111111]">
                Featured products
              </h3>
              <p className="mt-1 text-xs text-[#5D5952]">
                {getProductTotalStock(currentSpotlight)} units across{" "}
                {currentSpotlight.variants.length} Size × Color variants
              </p>
            </div>

            <div className="relative my-5 flex items-center justify-center">
              <button
                type="button"
                onClick={() =>
                  setSpotlightIndex(
                    (i) =>
                      (i - 1 + spotlightList.length) % spotlightList.length,
                  )
                }
                aria-label="Previous featured product"
                className="z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#DED9D0] bg-white text-[#111111] shadow-xs transition hover:border-[#0F7A56]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <div className="mx-3 w-44 overflow-hidden rounded-xl border border-[#ECE8E1] bg-white p-2.5 shadow-sm">
                <div className="relative aspect-[4/5] w-full overflow-hidden rounded-lg bg-[#EFEDE8]">
                  <Image
                    src={
                      currentSpotlight.images[0]?.url ||
                      "/images/placeholder-product.svg"
                    }
                    alt={currentSpotlight.name}
                    fill
                    sizes="180px"
                    className="object-cover"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  setSpotlightIndex((i) => (i + 1) % spotlightList.length)
                }
                aria-label="Next featured product"
                className="z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#DED9D0] bg-white text-[#111111] shadow-xs transition hover:border-[#0F7A56]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="text-center">
              <p className="text-sm font-bold text-[#111111]">
                {currentSpotlight.name}
              </p>
              <p className="mt-0.5 text-xs font-semibold text-[#6E6A63]">
                {formatNaira(currentSpotlight.priceKobo)}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
