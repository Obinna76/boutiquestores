"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Hourglass } from "lucide-react";
import { AdminProductsPanel } from "@/components/admin/AdminProductsPanel";
import { BusinessAuthCard } from "@/components/partner/BusinessAuthCard";
import { LoadProblem, MessagePanel, WorkspaceSkeleton, primaryButton } from "@/components/partner/workspace";
import { createSellerProductRequest, fetchMySeller } from "@/lib/sellers/client";
import { isStoreSeller } from "@/lib/sellers/store-seller";
import { useAccountStore } from "@/lib/store/account-store";
import type { Seller } from "@/types/store";

const LIST = "/sell/dashboard?tab=products";

const unused = () => {};

/** The seller's "Add product" page. */
export function SellerAddProduct() {
  const status = useAccountStore((s) => s.status);
  const router = useRouter();
  const [seller, setSeller] = useState<Seller | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status !== "signed_in") return;
    let active = true;
    fetchMySeller()
      .then((s) => active && setSeller(s))
      .catch((err: unknown) => active && setError(err instanceof Error ? err.message : "Could not load your shop."))
      .finally(() => active && setLoaded(true));
    return () => {
      active = false;
    };
  }, [status]);

  if (status === "signed_out") return <BusinessAuthCard businessType="seller" />;
  if (status === "loading" || !loaded) return <WorkspaceSkeleton label="Loading your shop" />;
  if (error) return <LoadProblem message={error} />;

  if (seller?.status !== "approved") {
    return (
      <MessagePanel icon={Hourglass} title="Your shop is not open yet" text="You can add products once your seller account is approved.">
        <Link href="/sell" className={primaryButton}>
          View your application
        </Link>
      </MessagePanel>
    );
  }

  return (
    <AdminProductsPanel
      products={[]}
      sellerMode
      autoApproved={isStoreSeller(seller.id)}
      sellerDiscount={seller.discount}
      sellRange={{ sells: seller.sells, sellsFor: seller.sellsFor }}
      imagePurpose="seller-product"
      onDone={() => router.push(LIST)}
      onAddProduct={async (product) => {
        await createSellerProductRequest(product);
      }}
      // The add page has no product list, so nothing below is ever called.
      onUpdateProduct={unused}
      onUpdateVariantStock={unused}
      onTogglePublished={unused}
      onLabelProduct={async () => {}}
    />
  );
}
