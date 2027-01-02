"use client";

import { useEffect, useMemo, useState } from "react";
import { fetchSellerProducts } from "@/lib/sellers/client";
import { countsAsSale, needsSeller } from "@/lib/sellers/order-view";
import { formatNaira } from "@/lib/utils/currency";
import type { Product, Seller } from "@/types/store";
import type { SellerOrderView } from "@/lib/sellers/seller-orders";
import { followerTotal } from "@/lib/sellers/follower-total";
import { FollowersCard } from "@/components/sellers/FollowersCard";
import { ShopLinkShare } from "@/components/sellers/ShopLinkShare";
import { SellerOrderList } from "@/components/sellers/SellerOrderList";
import { EarningsPanel, FirstSaleSteps, OrderStages, SalesPanel, Thumb, Worklist } from "@/components/sellers/SellerOverviewParts";
import { Skeleton } from "@/components/ui/motion";
import { Card, Pill } from "@/components/partner/workspace";

const LOW_STOCK = 2;
const ORDERS = "/sell/dashboard?tab=orders";
const PRODUCTS = "/sell/dashboard?tab=products";

interface Props {
  seller: Seller;
  orders: SellerOrderView[];
}

/**
 * Seller home: what needs doing first, then money, then orders and stock.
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

  const live = products?.filter((p) => p.isPublished && p.reviewStatus === "approved").length ?? 0;
  const hasOrders = orders.length > 0;

  return (
    <div className="space-y-5 sm:space-y-6">
      <h1 className="sr-only">Overview</h1>

      {hasOrders && (
        <>
          <Worklist orders={todo} />
          <div className="grid gap-4 lg:grid-cols-5">
            <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
              <EarningsPanel
                salesKobo={salesKobo}
                earningsKobo={earningsKobo}
                commissionPercent={seller.commissionPercent}
                paidOrders={sales.length}
                photoUrl={seller.shopFrontImage?.url}
              />
              <OrderStages orders={orders} />
            </div>
            <SalesPanel sales={sales} />
          </div>
        </>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-3">
        <div className="grid min-w-0 gap-4 lg:col-span-2">
          {hasOrders ? (
            <Card fold title="Recent orders" link={{ href: ORDERS, label: "All orders" }}>
              <SellerOrderList orders={orders.slice(0, 5)} />
            </Card>
          ) : products || productsFailed ? (
            <FirstSaleSteps added={productsFailed || (products ?? []).length > 0} live={live > 0} />
          ) : (
            <Skeleton className="h-80 w-full rounded-2xl" />
          )}
          {topProducts.length > 0 && <BestSellers products={topProducts} />}
        </div>
        <div className="grid min-w-0 gap-4">
          <FollowersCard count={followerTotal(seller)} />
          <ShopLinkShare />
          <StockCard products={products} failed={productsFailed} live={live} />
        </div>
      </div>
    </div>
  );
}

/** The most sold products. The bar compares each one with the top seller. */
function BestSellers({ products }: { products: Array<{ id: string; name: string; imageUrl: string; quantity: number; kobo: number }> }) {
  const most = products[0].quantity;
  return (
    <Card fold title="Best sellers">
      <ol className="space-y-4">
        {products.map((p) => (
          <li key={p.id} className="flex items-center gap-3">
            <Thumb src={p.imageUrl} />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3">
                <p className="truncate text-sm font-semibold">{p.name}</p>
                <p className="shrink-0 text-sm font-bold tabular-nums">{formatNaira(p.kobo)}</p>
              </div>
              <div className="mt-1.5 flex items-center gap-3">
                <span aria-hidden className="h-2 flex-1 overflow-hidden rounded-full bg-[#F0EDE7]">
                  <span className="block h-full rounded-full bg-[#1BAA7A]" style={{ width: `${(p.quantity / most) * 100}%` }} />
                </span>
                <span className="w-14 shrink-0 text-right text-xs text-[#6E6A63] tabular-nums">{p.quantity} sold</span>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}

/** How many products buyers can see, and the sizes about to run out. */
function StockCard({ products, failed, live }: { products: Product[] | null; failed: boolean; live: number }) {
  const lowStock = useMemo(
    () =>
      (products ?? [])
        .flatMap((p) =>
          p.variants
            .filter((v) => v.stock <= LOW_STOCK)
            .map((v) => ({ key: `${p.id}:${v.sku}`, name: p.name, imageUrl: p.images[0]?.url, label: [v.size, v.color].filter(Boolean).join(" · "), stock: v.stock })),
        )
        .sort((a, b) => a.stock - b.stock),
    [products],
  );
  const waiting = products?.filter((p) => p.reviewStatus === "pending").length ?? 0;

  return (
    <Card fold title="Your stock" link={{ href: PRODUCTS, label: "Products" }}>
      {failed ? (
        <p className="text-sm text-[#6E6A63]">Stock did not load. Refresh the page to try again.</p>
      ) : !products ? (
        <div className="space-y-3" role="status" aria-label="Loading stock">
          <Skeleton className="h-7 w-full" />
          <Skeleton className="h-7 w-3/4" />
        </div>
      ) : products.length === 0 ? (
        <p className="text-sm text-[#6E6A63]">Products you add show here.</p>
      ) : (
        <>
          <p className="text-sm text-[#5D5952]">
            <strong className="font-bold text-[#111111]">{live}</strong> live in the shop
            {waiting > 0 && (
              <>
                , <strong className="font-bold text-[#111111]">{waiting}</strong> waiting for approval
              </>
            )}
          </p>
          {lowStock.length === 0 ? (
            <p className="mt-3 border-t border-[#F0EDE7] pt-3 text-sm text-[#6E6A63]">Nothing is running low.</p>
          ) : (
            <ul className="mt-3 divide-y divide-[#F0EDE7] border-t border-[#F0EDE7]">
              {lowStock.slice(0, 5).map((v) => (
                <li key={v.key} className="flex items-center gap-3 py-2.5">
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
          {lowStock.length > 5 && <p className="pt-2 text-xs text-[#6E6A63]">And {lowStock.length - 5} more running low.</p>}
        </>
      )}
    </Card>
  );
}
