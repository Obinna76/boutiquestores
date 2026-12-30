"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, CircleAlert, ClipboardList, PackageCheck, Plus, ShoppingBag, Store, Tag } from "lucide-react";
import { fetchSellerProducts } from "@/lib/sellers/client";
import { countsAsSale, needsSeller } from "@/lib/sellers/order-view";
import { formatNaira } from "@/lib/utils/currency";
import type { Product, Seller } from "@/types/store";
import type { SellerOrderView } from "@/lib/sellers/seller-orders";
import { AnimatedNumber, TrendChart, formatNairaCompact } from "@/components/ui/dashboard-charts";
import { ShopLinkShare } from "@/components/sellers/ShopLinkShare";
import { SellerOrderList } from "@/components/sellers/SellerOrderList";
import { Skeleton } from "@/components/ui/motion";
import { SectionLink } from "@/components/partner/WorkspaceNav";
import { Card, Empty, Metric, PageHead, Pill, formatWhen, greeting, primaryButton } from "@/components/partner/workspace";

const LOW_STOCK = 2;
const DAYS = 7;
const ORDERS = "/sell/dashboard?tab=orders";
const PRODUCTS = "/sell/dashboard?tab=products";

interface Props {
  seller: Seller;
  orders: SellerOrderView[];
}

/**
 * Seller home: what needs doing first, then money, then stock.
 * Built from the seller's own orders and products only. Buyer details are never shown.
 */
export function SellerOverview({ seller, orders }: Props) {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [productsFailed, setProductsFailed] = useState(false);

  useEffect(() => {
    let active = true;
    fetchSellerProducts()
      .then((list) => active && setProducts(list))
      .catch(() => active && setProductsFailed(true));
    return () => {
      active = false;
    };
  }, []);

  const todo = useMemo(() => orders.filter(needsSeller), [orders]);
  const nextDeadline = todo
    .map((o) => o.deliveryDeadline)
    .filter((d): d is string => !!d)
    .sort()[0];

  const sales = useMemo(() => orders.filter(countsAsSale), [orders]);
  const salesKobo = sales.reduce((sum, o) => sum + o.itemsSubtotalKobo, 0);
  const earningsKobo = Math.round((salesKobo * (100 - seller.commissionPercent)) / 100);

  const topProducts = useMemo(() => {
    const byProduct = new Map<string, { id: string; name: string; imageUrl: string; quantity: number; kobo: number }>();
    for (const order of sales) {
      for (const item of order.items) {
        const entry = byProduct.get(item.productId) ?? { id: item.productId, name: item.name, imageUrl: item.imageUrl, quantity: 0, kobo: 0 };
        entry.quantity += item.quantity;
        entry.kobo += item.unitPriceKobo * item.quantity;
        byProduct.set(item.productId, entry);
      }
    }
    return [...byProduct.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 4);
  }, [sales]);

  const week = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const days = Array.from({ length: DAYS }, (_, i) => {
      const day = new Date(today);
      day.setDate(today.getDate() - (DAYS - 1 - i));
      return { label: day.toLocaleDateString("en-NG", { weekday: "short" }), value: 0, orders: 0 };
    });
    for (const order of sales) {
      const created = new Date(order.createdAt);
      created.setHours(0, 0, 0, 0);
      const index = DAYS - 1 - Math.round((today.getTime() - created.getTime()) / 86_400_000);
      if (index < 0 || index >= DAYS) continue;
      days[index].value += order.itemsSubtotalKobo;
      days[index].orders += 1;
    }
    return days.map((d) => ({ label: d.label, value: d.value, detail: `${d.orders} ${d.orders === 1 ? "order" : "orders"}` }));
  }, [sales]);
  const weekKobo = week.reduce((sum, d) => sum + d.value, 0);

  const lowStock = useMemo(
    () =>
      (products ?? [])
        .flatMap((p) =>
          p.variants
            .filter((v) => v.stock <= LOW_STOCK)
            .map((v) => ({ product: p.name, label: [v.size, v.color].filter(Boolean).join(" · "), stock: v.stock, key: `${p.id}:${v.sku}` })),
        )
        .sort((a, b) => a.stock - b.stock),
    [products],
  );
  const live = products?.filter((p) => p.isPublished).length;

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHead
        eyebrow={greeting()}
        title={seller.businessName}
        action={
          <SectionLink href={`${PRODUCTS}&add=1`} className={primaryButton}>
            <Plus className="h-4 w-4" aria-hidden />
            Add product
          </SectionLink>
        }
      />

      {todo.length > 0 && (
        <SectionLink
          href={`${ORDERS}&show=todo`}
          className="flex items-center gap-3 rounded-2xl bg-lime p-4 text-brand transition hover:brightness-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:px-5"
        >
          <CircleAlert className="h-5 w-5 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block font-sans text-base font-bold">
              {todo.length} {todo.length === 1 ? "order needs" : "orders need"} you
            </span>
            {nextDeadline && <span className="block text-sm text-brand/85">First deadline: {formatWhen(nextDeadline)}</span>}
          </span>
          <ArrowRight className="h-5 w-5 shrink-0" aria-hidden />
        </SectionLink>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="flex flex-col justify-between gap-8 rounded-2xl bg-brand p-5 text-white sm:p-6">
          <div>
            <h2 className="text-sm font-medium tracking-normal text-white/80">Your earnings</h2>
            <p className="mt-1 font-sans text-4xl font-extrabold tracking-tight">
              <AnimatedNumber value={earningsKobo} format={formatNaira} />
            </p>
            <p className="mt-1 text-sm text-white/75">From all paid orders</p>
          </div>
          <dl className="space-y-2.5 border-t border-white/15 pt-4 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-white/75">Total sales</dt>
              <dd className="font-semibold tabular-nums">{formatNaira(salesKobo)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-white/75">Commission ({seller.commissionPercent}%)</dt>
              <dd className="font-semibold tabular-nums">{salesKobo > 0 && "−"}{formatNaira(salesKobo - earningsKobo)}</dd>
            </div>
          </dl>
        </section>

        <Card className="lg:col-span-2">
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <h2 className="font-sans text-base font-bold">Last 7 days</h2>
            <p className="text-sm font-bold tabular-nums">{formatNaira(weekKobo)}</p>
          </div>
          <TrendChart points={week} ariaLabel="Sales for the last 7 days" formatValue={formatNaira} formatTick={formatNairaCompact} />
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Metric label="To do" value={todo.length} hint={todo.length > 0 ? "Pack or hand over" : "All caught up"} icon={PackageCheck} href={`${ORDERS}&show=todo`} attention={todo.length > 0} />
        <Metric label="Paid orders" value={sales.length} hint="With your items" icon={ShoppingBag} href={ORDERS} />
        <Metric label="In the shop" value={live ?? "—"} hint="Published products" icon={Store} href={PRODUCTS} />
        <Metric label="Low stock" value={products ? lowStock.length : "—"} hint={`Sizes with ${LOW_STOCK} or fewer`} icon={Tag} href={PRODUCTS} attention={lowStock.length > 0} />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-3">
        <Card title="Recent orders" link={orders.length > 0 ? { href: ORDERS, label: "All orders" } : undefined} className="lg:col-span-2">
          {orders.length === 0 ? (
            <Empty icon={ClipboardList} title="No orders yet" text="Share your shop link to bring in your first buyer." />
          ) : (
            <SellerOrderList orders={orders.slice(0, 5)} />
          )}
        </Card>

        <div className="grid gap-4">
          <ShopLinkShare />
          <Card title="Stock alerts" link={lowStock.length > 0 ? { href: PRODUCTS, label: "Restock" } : undefined}>
            {productsFailed ? (
              <p className="text-sm text-[#6E6A63]">Stock did not load. Refresh the page to try again.</p>
            ) : !products ? (
              <div className="space-y-3" role="status" aria-label="Loading stock">
                <Skeleton className="h-7 w-full" />
                <Skeleton className="h-7 w-3/4" />
              </div>
            ) : lowStock.length === 0 ? (
              <p className="text-sm text-[#6E6A63]">Nothing is running low.</p>
            ) : (
              <ul className="divide-y divide-[#F0EDE7]">
                {lowStock.slice(0, 5).map((v) => (
                  <li key={v.key} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{v.product}</span>
                      <span className="block truncate text-xs text-[#6E6A63]">{v.label}</span>
                    </span>
                    <Pill tone={v.stock === 0 ? "bad" : "todo"}>{v.stock === 0 ? "Sold out" : `${v.stock} left`}</Pill>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      {topProducts.length > 0 && (
        <Card title="Best sellers">
          <ul className="grid gap-x-8 sm:grid-cols-2">
            {topProducts.map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-2.5">
                <span className="relative h-14 w-12 shrink-0 overflow-hidden rounded-lg bg-[#EFEDE8]">
                  {p.imageUrl && <Image src={p.imageUrl} alt="" fill sizes="48px" className="object-cover" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{p.name}</span>
                  <span className="block text-xs text-[#6E6A63]">{p.quantity} sold</span>
                </span>
                <span className="text-sm font-bold tabular-nums">{formatNaira(p.kobo)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
