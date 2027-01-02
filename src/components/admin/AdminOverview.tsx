"use client";

import { isStoreItem } from "@/lib/sellers/store-seller";
import { adminPath } from "@/lib/utils/admin-path";
import Image from "next/image";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Bike,
  Boxes,
  CheckCircle2,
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
import { DutyCard, StageStrip, limeButton, type Stage } from "@/components/partner/duty";
import { Card, Empty, Pill } from "@/components/partner/workspace";
import { Thumb } from "@/components/sellers/SellerOverviewParts";
import { AnimatedNumber, TrendChart, formatNairaCompact } from "@/components/ui/dashboard-charts";
import { Skeleton } from "@/components/ui/motion";
import { findStuckOrders } from "@/lib/tracking/stuck-orders";
import { getProductTotalStock } from "@/lib/utils/catalog";
import { formatNaira } from "@/lib/utils/currency";
import type { Order, Product } from "@/types/store";

interface AdminOverviewProps {
  products: Product[];
  productsLoaded: boolean;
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

const PHOTO = "/images/admin-duty.webp";
const LOW_STOCK = 2;
const LOW_STOCK_ROWS = 5;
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

/** Counts orders by where they are now, from new to finished. Cancelled orders are left out. */
function buildStages(orders: Order[], loaded: boolean): Stage[] {
  const counts = { placed: 0, preparing: 0, moving: 0, done: 0 };
  for (const { trackingStatus } of orders) {
    if (trackingStatus === "cancelled") continue;
    if (trackingStatus === "order_placed") counts.placed += 1;
    else if (trackingStatus === "payment_confirmed" || trackingStatus === "packed") counts.preparing += 1;
    else if (trackingStatus === "delivered" || trackingStatus === "picked_up") counts.done += 1;
    else counts.moving += 1;
  }
  const stage = (label: string, count: number, tone: Stage["tone"]): Stage => ({ label, count: loaded ? count : "—", tone, href: adminHref("orders") });
  return [
    stage("New", counts.placed, "waiting"),
    stage("Preparing", counts.preparing, "todo"),
    stage("Sent or ready", counts.moving, "moving"),
    stage("Completed", counts.done, "done"),
  ];
}

interface Task {
  tab: AdminTab;
  icon: LucideIcon;
  label: string;
  count: number;
}

/** Everything waiting for the admin. Sections with nothing waiting are left out. */
function TaskList({ tasks }: { tasks: Task[] }) {
  const open = tasks.filter((task) => task.count > 0);
  const total = open.reduce((sum, task) => sum + task.count, 0);
  if (total === 0) {
    return (
      <p className="flex items-center gap-2.5 rounded-2xl bg-[#E6F3EC] px-4 py-3.5 text-sm font-medium text-[#0B5A40] sm:px-5">
        <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden />
        All caught up. Nothing is waiting for you.
      </p>
    );
  }
  return (
    <section className="overflow-hidden rounded-2xl border border-brand bg-white">
      <h2 className="bg-lime px-4 py-3 font-sans text-base font-bold text-brand sm:px-5">
        {total} {total === 1 ? "thing needs" : "things need"} you
      </h2>
      <ul className="grid gap-x-4 px-2 py-1.5 sm:grid-cols-2 sm:px-3">
        {open.map(({ tab, icon: Icon, label, count }) => (
          <li key={tab}>
            <SectionLink
              href={adminHref(tab)}
              className="flex min-h-12 items-center gap-3 rounded-xl px-2 py-1.5 text-sm font-semibold transition-colors hover:bg-[#FAF8F5] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
            >
              <Icon className="h-[18px] w-[18px] shrink-0 text-[#0F7A56]" aria-hidden />
              <span className="min-w-0 flex-1 truncate">{label}</span>
              <Pill tone="todo">{count}</Pill>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#9E9990]" aria-hidden />
            </SectionLink>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Admin home: what is waiting first, then sales and order stages, then recent orders and stock. */
export function AdminOverview({ products, productsLoaded, orders, ordersLoaded }: AdminOverviewProps) {
  const counts = useAdminCounts();
  const [period, setPeriod] = useState<Period>("30d");
  const [search, setSearch] = useState("");
  const [now] = useState(() => Date.now());

  const totalStockUnits = useMemo(() => products.reduce((sum, p) => sum + getProductTotalStock(p), 0), [products]);
  const stuckCount = useMemo(() => findStuckOrders(orders, now).length, [orders, now]);

  const buckets = useMemo(() => buildSalesBuckets(orders, period), [orders, period]);
  const periodKobo = buckets.reduce((sum, b) => sum + b.kobo, 0);
  const periodPaidKobo = buckets.reduce((sum, b) => sum + b.paidKobo, 0);
  const periodOrders = buckets.reduce((sum, b) => sum + b.orders, 0);
  const stages = useMemo(() => buildStages(orders, ordersLoaded), [orders, ordersLoaded]);
  const paidShare = periodKobo > 0 ? (periodPaidKobo / periodKobo) * 100 : 0;

  // The store's own products. Sellers look after their stock on their own dashboard.
  const lowStock = useMemo(
    () =>
      products
        .filter((p) => isStoreItem(p.sellerId))
        .flatMap((p) =>
          p.variants
            .filter((v) => v.stock <= LOW_STOCK)
            .map((v) => ({ key: `${p.id}:${v.sku}`, name: p.name, imageUrl: p.images[0]?.url, label: [v.size, v.color].filter(Boolean).join(" · "), stock: v.stock })),
        )
        .sort((a, b) => a.stock - b.stock),
    [products],
  );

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

  // Money and people first, then goods, then applications.
  const tasks: Task[] = [
    { tab: "confirm_payment", icon: CreditCard, label: "Payments to confirm", count: counts.confirm_payment ?? 0 },
    { tab: "support", icon: MessagesSquare, label: "Customers waiting for support", count: counts.support ?? 0 },
    { tab: "stuck", icon: AlertTriangle, label: "Stuck orders", count: stuckCount },
    { tab: "collection", icon: Boxes, label: "Goods to confirm at centres", count: counts.collection ?? 0 },
    { tab: "ready_delivery", icon: Truck, label: "Packages ready for delivery", count: counts.ready_delivery ?? 0 },
    { tab: "products", icon: Package, label: "Seller products to review", count: counts.products ?? 0 },
    { tab: "riders", icon: Bike, label: "Rider applications", count: counts.riders ?? 0 },
    { tab: "officers", icon: ClipboardCheck, label: "Officer applications", count: counts.officers ?? 0 },
  ];

  return (
    <div className="space-y-5 sm:space-y-6">
      <h1 className="sr-only">Store admin</h1>

      {ordersLoaded ? (
        <TaskList tasks={tasks} />
      ) : (
        <div role="status" aria-label="Loading what is waiting">
          <Skeleton className="h-28 w-full rounded-2xl" />
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-5">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
          <DutyCard
            photoUrl={PHOTO}
            actions={
              <SectionLink href={adminPath("/products/new")} className={limeButton}>
                <Plus className="h-4 w-4" aria-hidden />
                Add product
              </SectionLink>
            }
            detailsLabel="Sales breakdown"
            details={
              ordersLoaded ? (
                <>
                  <div aria-hidden className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-white/15">
                    {periodKobo > 0 && (
                      <>
                        <span className="bg-lime" style={{ width: `${paidShare}%` }} />
                        <span className="flex-1 bg-white/45" />
                      </>
                    )}
                  </div>
                  <dl className="mt-4 space-y-2.5 text-sm">
                    <div className="flex justify-between gap-3">
                      <dt className="flex items-center gap-2 text-white/80">
                        <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-lime" />
                        Paid
                      </dt>
                      <dd className="font-semibold tabular-nums">{formatNaira(periodPaidKobo)}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="flex items-center gap-2 text-white/80">
                        <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-white/45" />
                        Not paid yet
                      </dt>
                      <dd className="font-semibold tabular-nums">{formatNaira(periodKobo - periodPaidKobo)}</dd>
                    </div>
                  </dl>
                  <p className="mt-3 border-t border-white/15 pt-3 text-sm text-white/80">Cancelled orders are left out.</p>
                </>
              ) : undefined
            }
          >
            <h2 className="text-sm font-medium tracking-normal text-white/90">{PERIODS.find((p) => p.id === period)?.title}</h2>
            <p className="mt-1 font-sans text-4xl font-extrabold tracking-tight break-words">
              {ordersLoaded ? <AnimatedNumber value={periodKobo} format={formatNaira} /> : "—"}
            </p>
            <p className="mt-1 text-sm text-white/90">{ordersLoaded ? `From ${periodOrders} ${periodOrders === 1 ? "order" : "orders"}` : "Loading orders"}</p>
          </DutyCard>
          <StageStrip label="Orders by stage" stages={stages} />
        </div>

        <Card className="lg:col-span-3">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-sans text-base font-bold">Sales over time</h2>
            <div role="group" aria-label="Sales period" className="flex rounded-full bg-[#F1EEE8] p-1">
              {PERIODS.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={period === id}
                  onClick={() => setPeriod(id)}
                  className={`h-9 rounded-full px-3 text-[13px] font-semibold whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-brand sm:px-3.5 ${
                    period === id ? "bg-white text-[#111111] shadow-sm" : "text-[#5D5952] hover:text-[#111111]"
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

        <Card title="Our low stock" count={productsLoaded ? lowStock.length : undefined} link={{ href: adminHref("products"), label: "Products" }}>
          {!productsLoaded ? (
            <div className="space-y-3" role="status" aria-label="Loading stock">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : lowStock.length === 0 ? (
            <p className="text-sm text-[#6E6A63]">Nothing the store posted is running low.</p>
          ) : (
            <ul className="divide-y divide-[#F0EDE7]">
              {lowStock.slice(0, LOW_STOCK_ROWS).map((v) => (
                <li key={v.key} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                  <Thumb src={v.imageUrl} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{v.name}</span>
                    <span className="block truncate text-xs text-[#6E6A63]">{v.label}</span>
                  </span>
                  <Pill tone={v.stock === 0 ? "bad" : "todo"}>{v.stock === 0 ? "Sold out" : `${v.stock} left`}</Pill>
                </li>
              ))}
            </ul>
          )}
        </Card>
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
