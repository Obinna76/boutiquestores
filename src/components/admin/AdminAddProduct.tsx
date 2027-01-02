"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { AdminProductsPanel } from "@/components/admin/AdminProductsPanel";
import { PageHead } from "@/components/partner/workspace";
import { BackButton } from "@/components/ui/BackButton";
import { DashLoading } from "@/components/ui/motion";
import { useAdminStore } from "@/lib/store/admin-store";
import { adminPath } from "@/lib/utils/admin-path";

const unused = () => {};

/** Admin's "Add product" page, opened from Products or from My shop. */
export function AdminAddProduct() {
  const router = useRouter();
  const fromShop = useSearchParams().get("from") === "shop";
  const list = adminPath(fromShop ? "/shop?tab=products" : "?tab=products");

  const products = useAdminStore((s) => s.products);
  const productsLoaded = useAdminStore((s) => s.productsLoaded);
  const settings = useAdminStore((s) => s.settings);
  const settingsLoaded = useAdminStore((s) => s.settingsLoaded);
  const addProduct = useAdminStore((s) => s.addProduct);

  return (
    <div className="space-y-6">
      <BackButton fallback={list} />
      <PageHead title="Add product" subtitle="It goes into the store's own shop." />
      {/* The form takes its starting values once, so it waits for both. */}
      {productsLoaded && settingsLoaded ? (
        <AdminProductsPanel
          products={products}
          sellerDiscount={settings.discount}
          onDone={() => router.push(list)}
          onAddProduct={addProduct}
          onUpdateProduct={unused}
          onUpdateVariantStock={unused}
          onTogglePublished={unused}
          onLabelProduct={async () => {}}
        />
      ) : (
        <DashLoading label="Loading" />
      )}
    </div>
  );
}
