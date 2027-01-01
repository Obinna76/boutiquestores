"use client";

import { adminPath } from "@/lib/utils/admin-path";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo } from "react";
import { ClipboardList, Package, Plus, ShoppingBag } from "lucide-react";
import { getClientAuth } from "@/lib/firebase/client";
import { useAdminStore } from "@/lib/store/admin-store";
import { saveProductLabels, saveProductReview } from "@/lib/data/admin-sync";
import { isReadyToPack } from "@/lib/sellers/order-readiness";
import { formatNaira } from "@/lib/utils/currency";
import { AdminProductsPanel } from "@/components/admin/AdminProductsPanel";
import { DiscountSettingsCard } from "@/components/partner/DiscountSettingsCard";
import { AdminOrderList } from "@/components/admin/AdminOrderList";
import { PillTabs } from "@/components/partner/ui";
import { SectionLink } from "@/components/partner/WorkspaceNav";
import { Card, Empty, Metric, PageHead, Pill, primaryButton } from "@/components/partner/workspace";
import { AnimatedNumber } from "@/components/ui/dashboard-charts";
import { DashLoading } from "@/components/ui/motion";
import type { SellerDiscountInput } from "@/lib/sellers/schema";

type Tab = "overview" | "products" | "discounts" | "orders";

const TABS: { id: Tab; label: string }[] = [
  { id: "overview", label: "Home" },
  { id: "products", label: "Products" },
  { id: "discounts", label: "Discounts" },
  { id: "orders", label: "Orders" },
];

const LOW_STOCK = 2;
const RECENT = 10;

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
  const toggleProductOnGoogle = useAdminStore((s) => s.toggleProductOnGoogle);
  const productsLoaded = useAdminStore((s) => s.productsLoaded);
  const params = useSearchParams();
  const tab = TABS.find((t) => t.id === params.get("tab"))?.id ?? "overview";
  // Dropped once the form has opened, so a refresh does not reopen it.
  const adding = tab === "products" && params.get("add") === "1";
  useEffect(() => {
    if (adding && productsLoaded) window.history.replaceState(null, "", adminPath("/shop?tab=products"));
  }, [adding, productsLoaded]);
  const openTab = (id: Tab) => window.history.pushState(null, "", id === "overview" ? adminPath("/shop") : adminPath(`/shop?tab=${id}`));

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

  const recentOrders = storeOrders.slice(0, RECENT);

  return (
    <div className="space-y-6">
      <PageHead
        title="My shop"
        subtitle="The store's own items, run the same way as a seller's shop."
        action={
          <SectionLink href={adminPath("/shop?tab=products&add=1")} className={primaryButton}>
            <Plus className="h-4 w-4" aria-hidden />
            Add product
          </SectionLink>
        }
      />

      <PillTabs label="My shop sections" tabs={TABS} value={tab} onChange={openTab} />

      {tab === "overview" && (
        <>
          <div className="grid gap-4 lg:grid-cols-3">
            <section className="rounded-2xl bg-brand p-5 text-white sm:p-6">
              <h2 className="text-sm font-medium tracking-normal text-white/80">Store sales</h2>
              <p className="mt-1 font-sans text-4xl font-extrabold tracking-tight break-words">
                <AnimatedNumber value={salesKobo} format={formatNaira} />
              </p>
              <p className="mt-1 text-sm text-white/75">Store items in paid orders</p>
            </section>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:col-span-2">
              <Metric label="Store orders" value={storeOrders.length} hint="With store items" icon={ShoppingBag} href={adminPath("/shop?tab=orders")} />
              <Metric label="Products" value={storeProducts.length} hint="Store items" icon={Package} href={adminPath("/shop?tab=products")} />
            </div>
          </div>
          <Card title="Low stock" count={lowStock.length > 0 ? lowStock.length : undefined} link={lowStock.length > 0 ? { href: adminPath("/shop?tab=products"), label: "Restock" } : undefined}>
            {lowStock.length === 0 ? (
              <p className="text-sm text-[#6E6A63]">Nothing is running low.</p>
            ) : (
              <ul className="divide-y divide-[#F0EDE7]">
                {lowStock.map((row) => (
                  <li key={row.sku} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{row.product}</span>
                      <span className="block truncate text-xs text-[#6E6A63]">{row.label}</span>
                    </span>
                    <Pill tone={row.stock === 0 ? "bad" : "todo"}>{row.stock === 0 ? "Sold out" : `${row.stock} left`}</Pill>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}

      {tab === "products" &&
        (productsLoaded ? (
          <AdminProductsPanel
            products={storeProducts}
            onReviewProduct={saveProductReview}
            onLabelProduct={saveProductLabels}
            onUpdateVariantStock={updateVariantStock}
            onTogglePublished={toggleProductPublished}
            onToggleGoogle={toggleProductOnGoogle}
            onAddProduct={addProduct}
            onUpdateProduct={updateProduct}
            sellerDiscount={settings.discount}
            startAdding={adding}
          />
        ) : (
          <DashLoading label="Loading products" />
        ))}

      {tab === "discounts" && <DiscountSettingsCard saved={settings.discount} subject="the store's products" saveDiscount={saveStoreDiscount} />}

      {tab === "orders" && (
        <Card title="Latest store orders" count={storeOrders.length} link={storeOrders.length > 0 ? { href: adminPath("?tab=store_orders"), label: "All store orders" } : undefined}>
          {recentOrders.length === 0 ? (
            <Empty icon={ClipboardList} title="No store orders yet" text="Orders with the store's own items appear here." />
          ) : (
            <AdminOrderList orders={recentOrders} />
          )}
        </Card>
      )}
    </div>
  );
}
