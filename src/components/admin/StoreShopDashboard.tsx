"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ClipboardList, Home, Package, Percent, ShoppingBag, TrendingUp } from "lucide-react";
import { getClientAuth } from "@/lib/firebase/client";
import { useAdminStore } from "@/lib/store/admin-store";
import { saveProductLabels } from "@/lib/data/admin-sync";
import { isReadyToPack } from "@/lib/sellers/order-readiness";
import { formatNaira } from "@/lib/utils/currency";
import { AdminProductsPanel } from "@/components/admin/AdminProductsPanel";
import { DiscountSettingsCard } from "@/components/partner/DiscountSettingsCard";
import { DashHero, DashNav, DashStat, type DashNavItem } from "@/components/ui/dashboard-cards";
import type { SellerDiscountInput } from "@/lib/sellers/schema";

type Tab = "overview" | "products" | "discounts" | "orders";

const LOW_STOCK = 2;

/** Sends the store's discount change to the admin route, using the signed-in admin's token. */
async function saveStoreDiscount(input: SellerDiscountInput) {
  const user = getClientAuth().currentUser;
  if (!user) throw new Error("Please sign in again.");
  const token = await user.getIdToken();
  const response = await fetch("/api/admin/shop/discount", {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(input),
  });
  const data = (await response.json().catch(() => ({}))) as { error?: string; discount?: { enabled: boolean; percent: number; tagColor: SellerDiscountInput["tagColor"] } };
  if (!response.ok || !data.discount) throw new Error(data.error ?? "Could not save the store discount.");
  return data.discount;
}

/** The store's own shop, laid out like a seller's workspace: same tabs, store items only, no commission or payouts. */
export function StoreShopDashboard() {
  const products = useAdminStore((s) => s.products);
  const orders = useAdminStore((s) => s.orders);
  const settings = useAdminStore((s) => s.settings);
  const addProduct = useAdminStore((s) => s.addProduct);
  const updateProduct = useAdminStore((s) => s.updateProduct);
  const updateVariantStock = useAdminStore((s) => s.updateVariantStock);
  const toggleProductPublished = useAdminStore((s) => s.toggleProductPublished);
  const [tab, setTab] = useState<Tab>("overview");

  useEffect(() => useAdminStore.getState().startSync(), []);

  const storeProducts = useMemo(() => products.filter((p) => !p.sellerId), [products]);

  // Store items only: the store's share of each order, counted once payment is confirmed.
  const storeOrders = useMemo(() => orders.filter((o) => o.items.some((i) => !i.sellerId)), [orders]);
  const paidStoreOrders = useMemo(() => storeOrders.filter(isReadyToPack), [storeOrders]);
  const salesKobo = useMemo(
    () =>
      paidStoreOrders.reduce(
        (sum, o) => sum + o.items.filter((i) => !i.sellerId).reduce((s, i) => s + i.unitPriceKobo * i.quantity, 0),
        0,
      ),
    [paidStoreOrders],
  );

  const lowStock = useMemo(
    () =>
      storeProducts.flatMap((p) =>
        p.variants
          .filter((v) => v.stock <= LOW_STOCK)
          .map((v) => ({ product: p.name, label: [v.size, v.color].filter(Boolean).join(" · "), stock: v.stock, sku: v.sku })),
      ),
    [storeProducts],
  );

  const navItems: DashNavItem<Tab>[] = [
    { key: "overview", label: "Dashboard", icon: Home },
    { key: "products", label: "Products", icon: Package },
    { key: "discounts", label: "Discounts", icon: Percent },
    { key: "orders", label: "Orders", icon: ClipboardList },
  ];

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <DashHero
        eyebrow="Admin"
        title="My shop"
        subtitle="The store's own items, run the same way as a seller's shop."
        action={
          <Link href="/admin" className="inline-flex h-10 shrink-0 items-center rounded-full bg-white px-5 text-xs font-semibold text-brand hover:bg-lime">
            Back to admin
          </Link>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[200px_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <DashNav ariaLabel="My shop sections" items={navItems} active={tab} onSelect={setTab} animated />
        </aside>

        <div className="min-w-0 space-y-6">
          {tab === "overview" && (
            <>
              <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
                <DashStat label="Store sales" value={salesKobo} format={formatNaira} hint="Paid orders, store items" icon={TrendingUp} tone="green" />
                <DashStat label="Store orders" value={storeOrders.length} hint="Orders with store items" icon={ShoppingBag} tone="blue" />
                <DashStat label="Products" value={storeProducts.length} hint="Store items" icon={Package} tone="violet" />
              </div>
              <section className="rounded-2xl border border-[#ECE8E1] bg-white p-4 sm:p-5">
                <h2 className="text-sm font-bold text-[#111111]">Low stock</h2>
                {lowStock.length === 0 ? (
                  <p className="mt-2 text-xs text-[#6E6A63]">Nothing is running low.</p>
                ) : (
                  <ul className="mt-3 space-y-2 text-xs">
                    {lowStock.map((row) => (
                      <li key={row.sku} className="flex justify-between gap-3">
                        <span className="text-[#111111]">
                          {row.product} <span className="text-[#6E6A63]">{row.label}</span>
                        </span>
                        <span className="font-semibold text-rose-700">{row.stock} left</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          )}

          {tab === "products" && (
            <AdminProductsPanel
              products={storeProducts}
              onLabelProduct={saveProductLabels}
              onUpdateVariantStock={updateVariantStock}
              onTogglePublished={toggleProductPublished}
              onAddProduct={addProduct}
              onUpdateProduct={updateProduct}
              sellerDiscount={settings.discount}
            />
          )}

          {tab === "discounts" && (
            <DiscountSettingsCard
              saved={settings.discount}
              subject="the store's products"
              saveDiscount={saveStoreDiscount}
            />
          )}

          {tab === "orders" && (
            <section className="rounded-2xl border border-[#ECE8E1] bg-white p-4 sm:p-5">
              <p className="text-sm text-[#111111]">
                {storeOrders.length} {storeOrders.length === 1 ? "order has" : "orders have"} store items.
              </p>
              <Link href="/admin?tab=store_orders" className="mt-3 inline-flex h-10 items-center rounded-full bg-brand px-5 text-xs font-semibold text-white">
                Open Our Store Orders
              </Link>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
