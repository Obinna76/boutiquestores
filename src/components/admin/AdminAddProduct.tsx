"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AdminProductsPanel } from "@/components/admin/AdminProductsPanel";
import { LoadProblem, PageHead } from "@/components/partner/workspace";
import { BackButton } from "@/components/ui/BackButton";
import { DashLoading } from "@/components/ui/motion";
import { fetchAdminSellers } from "@/lib/sellers/client";
import { isStoreSeller } from "@/lib/sellers/store-seller";
import { useAdminStore } from "@/lib/store/admin-store";
import { adminPath } from "@/lib/utils/admin-path";
import type { Seller } from "@/types/store";

const unused = () => {};
const LIST = adminPath("?tab=products");

/** Admin's "Add product" page. The product goes into the store's own shop. */
export function AdminAddProduct() {
  const router = useRouter();
  const products = useAdminStore((s) => s.products);
  const productsLoaded = useAdminStore((s) => s.productsLoaded);
  const settings = useAdminStore((s) => s.settings);
  const settingsLoaded = useAdminStore((s) => s.settingsLoaded);
  const addProduct = useAdminStore((s) => s.addProduct);
  // Undefined while loading. Null when the store has no seller account yet.
  const [store, setStore] = useState<Seller | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchAdminSellers()
      .then((list) => active && setStore(list.find((s) => isStoreSeller(s.id)) ?? null))
      .catch((err: unknown) => active && setError(err instanceof Error ? err.message : "Could not load the store's shop."));
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <BackButton fallback={LIST} />
      <PageHead title="Add product" subtitle="It goes into the store's own shop." />
      {error ? (
        <LoadProblem message={error} />
      ) : productsLoaded && settingsLoaded && store !== undefined ? (
        // The form takes its starting values once, so it waits for all three.
        <AdminProductsPanel
          products={products}
          sellerDiscount={store ? store.discount : settings.discount}
          onDone={() => router.push(LIST)}
          onAddProduct={(product) => addProduct(store ? { ...product, sellerId: store.id, state: store.state, reviewStatus: "approved" } : product)}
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
