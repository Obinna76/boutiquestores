"use client";

import { adminPath } from "@/lib/utils/admin-path";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo } from "react";
import { AdminCollectionCentresPanel } from "@/components/admin/AdminCollectionCentresPanel";
import { AdminConfirmPaymentPanel } from "@/components/admin/AdminConfirmPaymentPanel";
import { AdminCustomersPanel } from "@/components/admin/AdminCustomersPanel";
import { AdminLandingPagePanel } from "@/components/admin/AdminLandingPagePanel";
import { parseAdminTab } from "@/components/admin/AdminNav";
import { AdminOfficersPanel } from "@/components/admin/AdminOfficersPanel";
import { AdminOrdersPanel } from "@/components/admin/AdminOrdersPanel";
import { AdminOverview } from "@/components/admin/AdminOverview";
import { AdminPayoutsPanel } from "@/components/admin/AdminPayoutsPanel";
import { AdminProductsPanel } from "@/components/admin/AdminProductsPanel";
import { AdminPromotionsPanel } from "@/components/admin/AdminPromotionsPanel";
import { AdminReadyForDeliveryPanel } from "@/components/admin/AdminReadyForDeliveryPanel";
import { AdminReferralsPanel } from "@/components/admin/AdminReferralsPanel";
import { AdminRefundsPanel } from "@/components/admin/AdminRefundsPanel";
import { AdminRidersPanel } from "@/components/admin/AdminRidersPanel";
import { AdminSellersPanel } from "@/components/admin/AdminSellersPanel";
import { AdminSettingsPanel } from "@/components/admin/AdminSettingsPanel";
import { AdminStuckOrdersPanel } from "@/components/admin/AdminStuckOrdersPanel";
import { AdminSupportPanel } from "@/components/admin/AdminSupportPanel";
import { PageHead } from "@/components/partner/workspace";
import { DashLoading, DashMotion, FadeSection } from "@/components/ui/motion";
import { saveProductLabels, saveProductReview } from "@/lib/data/admin-sync";
import { useAdminStore } from "@/lib/store/admin-store";

/** The admin sections. Which one shows comes from ?tab= in the address, so Back and refresh keep the place. */
export function AdminDashboardClient() {
  const params = useSearchParams();
  const tab = parseAdminTab(params.get("tab"));

  const products = useAdminStore((s) => s.products);
  const productsLoaded = useAdminStore((s) => s.productsLoaded);
  const orders = useAdminStore((s) => s.orders);
  const ordersLoaded = useAdminStore((s) => s.ordersLoaded);
  const settings = useAdminStore((s) => s.settings);
  const settingsLoaded = useAdminStore((s) => s.settingsLoaded);
  const updateVariantStock = useAdminStore((s) => s.updateVariantStock);
  const toggleProductPublished = useAdminStore((s) => s.toggleProductPublished);
  const toggleProductOnGoogle = useAdminStore((s) => s.toggleProductOnGoogle);
  const addProduct = useAdminStore((s) => s.addProduct);
  const updateProduct = useAdminStore((s) => s.updateProduct);
  const updateSettings = useAdminStore((s) => s.updateSettings);
  const deleteOrder = useAdminStore((s) => s.deleteOrder);
  const clearAllOrders = useAdminStore((s) => s.clearAllOrders);

  // "Add product" on the home page links here with add=1. It is dropped once the form has opened, so a refresh does not reopen it.
  const adding = tab === "products" && params.get("add") === "1";
  useEffect(() => {
    if (adding && productsLoaded) window.history.replaceState(null, "", adminPath("?tab=products"));
  }, [adding, productsLoaded]);

  // Orders with at least one item the store posted itself (no seller). Delivery progress is set by hand.
  const storeOrders = useMemo(() => orders.filter((o) => o.items.some((item) => !item.sellerId)), [orders]);

  return (
    <DashMotion>
      <FadeSection key={tab}>
        {tab === "overview" && <AdminOverview products={products} productsLoaded={productsLoaded} orders={orders} ordersLoaded={ordersLoaded} />}

        {tab === "orders" && (
          <AdminOrdersPanel
            title="Orders"
            subtitle="Every order. Open one to confirm payment or update its delivery."
            orders={orders}
            loaded={ordersLoaded}
            onDeleteOrder={deleteOrder}
            onClearAllOrders={clearAllOrders}
          />
        )}

        {tab === "store_orders" && (
          <AdminOrdersPanel
            title="Our store orders"
            subtitle="Orders with items the store posted itself. You update their delivery by hand."
            orders={storeOrders}
            loaded={ordersLoaded}
            onDeleteOrder={deleteOrder}
          />
        )}

        {tab === "confirm_payment" && <AdminConfirmPaymentPanel orders={orders} />}

        {tab === "products" && (
          <div className="space-y-6">
            <PageHead title="Products" subtitle="Stock, prices and products waiting for your review." />
            {productsLoaded ? (
              <AdminProductsPanel
                products={products}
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
            )}
          </div>
        )}

        {tab === "support" && <AdminSupportPanel />}
        {tab === "collection" && <AdminCollectionCentresPanel orders={orders} />}
        {tab === "ready_delivery" && <AdminReadyForDeliveryPanel orders={orders} />}
        {tab === "stuck" && <AdminStuckOrdersPanel orders={orders} />}
        {tab === "riders" && <AdminRidersPanel />}
        {tab === "officers" && <AdminOfficersPanel />}

        {tab === "sellers" && (
          <AdminSellersPanel products={products} notice={<AdminRefundsPanel orders={orders} />} />
        )}

        {tab === "payouts" && <AdminPayoutsPanel />}
        {tab === "promotions" && <AdminPromotionsPanel />}
        {tab === "referrals" && <AdminReferralsPanel />}
        {tab === "landing" && <AdminLandingPagePanel />}
        {tab === "customers" && <AdminCustomersPanel orders={orders} loaded={ordersLoaded} />}
        {tab === "settings" && (settingsLoaded ? <AdminSettingsPanel settings={settings} onSaveSettings={updateSettings} /> : <DashLoading label="Loading settings" />)}
      </FadeSection>
    </DashMotion>
  );
}
