"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ClipboardList, Hourglass, UserRound } from "lucide-react";
import Link from "next/link";
import { AdminProductsPanel } from "@/components/admin/AdminProductsPanel";
import {
  createSellerProductRequest,
  fetchMySeller,
  fetchSellerOrders,
  fetchSellerProducts,
  setSellerProductLabelsRequest,
  setSellerProductPublishedRequest,
  setSellerVariantStockRequest,
  updateSellerProductRequest,
} from "@/lib/sellers/client";
import { needsSeller, sellerOrderGroup, type SellerOrderGroup } from "@/lib/sellers/order-view";
import { usePublishBadge } from "@/lib/store/workspace-badges";
import { useAccountStore } from "@/lib/store/account-store";
import { logOut } from "@/lib/firebase/account";
import { DashMotion, FadeSection, Skeleton } from "@/components/ui/motion";
import { BusinessAuthCard } from "@/components/partner/BusinessAuthCard";
import { PayoutAccountPrompt } from "@/components/partner/PayoutAccountCard";
import { PartnerHeader, PillTabs } from "@/components/partner/ui";
import {
  Card,
  Empty,
  LoadProblem,
  MessagePanel,
  Toast,
  WorkspaceSkeleton,
  primaryButton,
} from "@/components/partner/workspace";
import { SellerApplyForm } from "@/components/sellers/SellerApplyForm";
import { SellerOrderList } from "@/components/sellers/SellerOrderList";
import { SellerOverview } from "@/components/sellers/SellerOverview";
import type { Product, Seller } from "@/types/store";
import type { SellerOrderView } from "@/lib/sellers/seller-orders";

export function SellerDashboard() {
  const status = useAccountStore((s) => s.status);
  const isPartner = useAccountStore((s) => s.isPartner);
  const router = useRouter();
  const params = useSearchParams();
  const tabParam = params.get("tab");
  const tab = tabParam === "orders" || tabParam === "products" ? tabParam : "overview";

  const [seller, setSeller] = useState<Seller | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [sellerError, setSellerError] = useState<string | null>(null);
  const [orders, setOrders] = useState<SellerOrderView[] | null>(null);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  useEffect(() => {
    if (status !== "signed_in") return;
    let active = true;
    fetchMySeller()
      .then((s) => active && setSeller(s))
      .catch((err: unknown) => active && setSellerError(err instanceof Error ? err.message : "Could not load your shop."))
      .finally(() => active && setLoaded(true));
    return () => {
      active = false;
    };
  }, [status]);

  const approved = seller?.status === "approved";
  useEffect(() => {
    if (!approved) return;
    let active = true;
    fetchSellerOrders()
      .then((list) => active && setOrders(list.orders))
      .catch((err: unknown) => active && setOrdersError(err instanceof Error ? err.message : "Could not load your orders."));
    return () => {
      active = false;
    };
  }, [approved]);

  usePublishBadge("orders", (orders ?? []).filter(needsSeller).length);

  /** After registration the seller lands on their profile, where the payout account lives. */
  function handleSellerApplied(created: Seller) {
    setSeller(created);
    router.push("/sell/profile");
  }

  if (status === "signed_out") return <BusinessAuthCard businessType="seller" />;
  if (status === "loading" || !loaded) return <WorkspaceSkeleton label="Loading your shop" />;
  if (sellerError) return <LoadProblem message={sellerError} />;

  if (!seller) {
    if (!isPartner) {
      return (
        <MessagePanel icon={UserRound} title="This is a customer account" text="Selling needs a business account with a different email. Sign out, then register your business.">
          <button type="button" onClick={() => void logOut()} className={primaryButton}>
            Sign out
          </button>
        </MessagePanel>
      );
    }
    return (
      <div className="space-y-6">
        <PartnerHeader eyebrow="Seller application" title="Sell on 9ja Boutique Stores" subtitle="Fill in your business details and bank account. The admin approves each seller before you can post products." />
        <SellerApplyForm onSubmitted={handleSellerApplied} />
      </div>
    );
  }

  if (!approved) {
    return (
      <MessagePanel icon={Hourglass} title="Your shop is not open yet" text="The dashboard opens once your seller account is approved.">
        <Link href="/sell" className={primaryButton}>
          View your application
        </Link>
      </MessagePanel>
    );
  }

  return (
    <DashMotion>
      <PayoutAccountPrompt bank={seller.bank} onSaved={(bank) => setSeller((prev) => (prev ? { ...prev, bank } : prev))} />
      <FadeSection key={tab}>
        {tab === "products" ? (
          <SellerProductsTab sellerDiscount={seller.discount} />
        ) : ordersError ? (
          <LoadProblem message={ordersError} />
        ) : !orders ? (
          <WorkspaceSkeleton label="Loading your orders" />
        ) : tab === "orders" ? (
          <SellerOrdersTab orders={orders} />
        ) : (
          <SellerOverview seller={seller} orders={orders} />
        )}
      </FadeSection>
    </DashMotion>
  );
}

function SellerProductsTab({ sellerDiscount }: { sellerDiscount: Seller["discount"] }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const closeError = useCallback(() => setError(null), []);
  // "Add product" on the home page links here with add=1. It is dropped at once so a refresh does not reopen the form.
  const addParam = useSearchParams().get("add");
  const [startAdding] = useState(addParam === "1");
  useEffect(() => {
    if (addParam) window.history.replaceState(null, "", "/sell/dashboard?tab=products");
  }, [addParam]);

  useEffect(() => {
    fetchSellerProducts()
      .then(setProducts)
      .catch((err: unknown) => setLoadError(err instanceof Error ? err.message : "Could not load products."))
      .finally(() => setLoading(false));
  }, []);

  function replaceProduct(saved: Product) {
    setProducts((prev) => {
      const exists = prev.some((p) => p.id === saved.id);
      return exists ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev];
    });
  }

  if (loadError) return <LoadProblem message={loadError} />;

  return (
    <div className="space-y-5">
      <h1 className="sr-only">Products</h1>
      <p className="max-w-2xl text-sm text-[#5D5952]">List new and original items only. New and edited products appear in the shop once the store approves them.</p>
      <Toast error={error} notice={null} onClose={closeError} />
      {loading ? (
        <div className="space-y-3" role="status" aria-label="Loading products">
          <Skeleton className="h-28 w-full rounded-2xl" />
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-24 w-full rounded-2xl" />
        </div>
      ) : (
        <AdminProductsPanel
          products={products}
          sellerMode
          startAdding={startAdding}
          sellerDiscount={sellerDiscount}
          imagePurpose="seller-product"
          onAddProduct={async (product) => replaceProduct(await createSellerProductRequest(product))}
          onUpdateProduct={async (product) => replaceProduct(await updateSellerProductRequest(product))}
          onLabelProduct={async (productId, labels) => replaceProduct(await setSellerProductLabelsRequest(productId, labels))}
          onTogglePublished={async (productId) => {
            const current = products.find((p) => p.id === productId);
            if (!current) return;
            try {
              replaceProduct(await setSellerProductPublishedRequest(productId, !current.isPublished));
            } catch (err) {
              setError(err instanceof Error ? err.message : "Could not change this product.");
            }
          }}
          onUpdateVariantStock={async (productId, sku, stock) => {
            try {
              replaceProduct(await setSellerVariantStockRequest(productId, sku, stock));
            } catch (err) {
              setError(err instanceof Error ? err.message : "Could not update stock.");
            }
          }}
        />
      )}
    </div>
  );
}

type OrderFilter = "all" | SellerOrderGroup;

const EMPTY_TEXT: Record<OrderFilter, [string, string]> = {
  all: ["No orders yet", "Orders with your products show here."],
  todo: ["All caught up", "Orders to pack or hand over show here."],
  moving: ["Nothing on the way", "Orders you have packed or handed over show here."],
  unpaid: ["No unpaid orders", "Orders waiting for the customer's payment show here."],
  done: ["No finished orders", "Delivered and cancelled orders show here."],
};

function SellerOrdersTab({ orders }: { orders: SellerOrderView[] }) {
  const show = useSearchParams().get("show");
  const filter: OrderFilter = show !== null && Object.hasOwn(EMPTY_TEXT, show) ? (show as OrderFilter) : "all";
  const count = (group: SellerOrderGroup) => orders.filter((o) => sellerOrderGroup(o) === group).length;
  const shown = filter === "all" ? orders : orders.filter((o) => sellerOrderGroup(o) === filter);
  const [title, text] = EMPTY_TEXT[filter];

  // Replaces the address instead of adding to it, so Back leaves the list rather than undoing each filter.
  function choose(next: OrderFilter) {
    window.history.replaceState(null, "", `/sell/dashboard?tab=orders${next === "all" ? "" : `&show=${next}`}`);
  }

  return (
    <div className="space-y-5">
      <h1 className="sr-only">Orders</h1>
      <PillTabs
        label="Filter orders"
        value={filter}
        onChange={choose}
        tabs={[
          { id: "all", label: "All", count: orders.length },
          { id: "todo", label: "To do", count: count("todo") },
          { id: "moving", label: "On the way", count: count("moving") },
          { id: "unpaid", label: "Awaiting payment", count: count("unpaid") },
          { id: "done", label: "Finished", count: count("done") },
        ]}
      />
      <Card>{shown.length === 0 ? <Empty icon={ClipboardList} title={title} text={text} /> : <SellerOrderList orders={shown} />}</Card>
    </div>
  );
}
