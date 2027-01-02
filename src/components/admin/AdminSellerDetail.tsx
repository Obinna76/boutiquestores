"use client";

import { adminPath } from "@/lib/utils/admin-path";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Banknote, Package, ShoppingBag, TrendingUp } from "lucide-react";
import { StateSelect } from "@/components/account/AuthModal";
import { AdminOrderList } from "@/components/admin/AdminOrderList";
import {
  AccountCard,
  BankCard,
  DecisionCard,
  Detail,
  DetailList,
  IdentityCard,
  PayoutsCard,
  ProfileFallback,
  ProfileHeader,
  dangerButton,
  formatDate,
  useAdminRecord,
  usePayeePayouts,
  useProfileAction,
} from "@/components/admin/AdminProfile";
import { PillTabs, inputClass, labelClass } from "@/components/partner/ui";
import { Card, Empty, Metric, Pill, Toast, primaryButton, secondaryButton, type PillTone } from "@/components/partner/workspace";
import { stateName } from "@/lib/constants/nigeria-states";
import { ITEM_GROUPS } from "@/lib/constants/product-items";
import { AUDIENCE_LABEL } from "@/lib/utils/audience";
import { saveProductReview } from "@/lib/data/admin-sync";
import { followerTotal } from "@/lib/sellers/follower-total";
import { deleteSellerAdmin, fetchAdminSellers, setAdminSellerFollowers, setAdminSellerState, setAdminSellerStatus } from "@/lib/sellers/client";
import { isReadyToPack } from "@/lib/sellers/order-readiness";
import { useAdminStore } from "@/lib/store/admin-store";
import { getProductTotalStock } from "@/lib/utils/catalog";
import { formatNaira } from "@/lib/utils/currency";
import type { Order, Product, Seller, SellerStatus } from "@/types/store";

const LIST_HREF = adminPath("?tab=sellers");

const REVIEW: Record<NonNullable<Product["reviewStatus"]>, { label: string; tone: PillTone }> = {
  pending: { label: "Awaiting review", tone: "todo" },
  approved: { label: "Approved", tone: "done" },
  rejected: { label: "Rejected", tone: "bad" },
};

const DONE: Record<SellerStatus, string> = {
  approved: "Seller approved. They can sell now.",
  rejected: "Application rejected.",
  suspended: "Seller suspended.",
  pending: "Moved back to pending.",
};

type Tab = "overview" | "products" | "orders" | "payouts";

/** This seller's items in one order, when the order is paid (or pay on delivery) and their part was not cancelled. */
/** For example "Footwear, Bags for Men". */
function sellsText(seller: Seller): string {
  const kinds = ITEM_GROUPS.filter((g) => seller.sells?.includes(g.id)).map((g) => g.label);
  if (kinds.length === 0) return "Not answered";
  const audiences = (seller.sellsFor ?? []).map((a) => AUDIENCE_LABEL[a]);
  return audiences.length > 0 ? `${kinds.join(", ")} for ${audiences.join(", ")}` : kinds.join(", ");
}

function saleKobo(order: Order, sellerId: string): number {
  if (!isReadyToPack(order) || order.trackingStatus === "cancelled") return 0;
  if (order.sellerDeliveries?.[sellerId]?.status === "cancelled") return 0;
  return order.items.filter((i) => i.sellerId === sellerId).reduce((sum, i) => sum + i.unitPriceKobo * i.quantity, 0);
}

export function AdminSellerDetail({ sellerId }: { sellerId: string }) {
  const router = useRouter();
  const { record: seller, setRecord: setSeller, loading, loadError } = useAdminRecord(fetchAdminSellers, sellerId);
  const { busy, error, notice, closeMessage, run } = useProfileAction();
  const { payouts, payoutError, paidOut, stillToPay } = usePayeePayouts(sellerId);
  // The admin frame already keeps the products in sync, so this page shares them.
  const allProducts = useAdminStore((s) => s.products);
  const productsLoaded = useAdminStore((s) => s.productsLoaded);
  const productError = useAdminStore((s) => s.productsError);
  const products = useMemo(
    () => (productsLoaded ? allProducts.filter((p) => p.sellerId === sellerId) : null),
    [allProducts, productsLoaded, sellerId],
  );
  const [tab, setTab] = useState<Tab>("overview");
  const [stateDraft, setStateDraft] = useState("");
  /** Null until the admin types, so the box shows the saved number. */
  const [followersDraft, setFollowersDraft] = useState<string | null>(null);

  const allOrders = useAdminStore((s) => s.orders);
  const ordersLoaded = useAdminStore((s) => s.ordersLoaded);
  const orders = useMemo(
    () => allOrders.filter((o) => o.sellerIds?.includes(sellerId) || o.items.some((i) => i.sellerId === sellerId)),
    [allOrders, sellerId],
  );
  const sales = useMemo(() => orders.reduce((sum, o) => sum + saleKobo(o, sellerId), 0), [orders, sellerId]);

  if (!seller) return <ProfileFallback loading={loading} loadError={loadError} what="seller" />;

  const { id, businessName } = seller;
  const toReview = products?.filter((p) => p.reviewStatus === "pending").length ?? 0;

  const changeStatus = (status: SellerStatus) =>
    run(status, async () => setSeller(await setAdminSellerStatus(id, status)), DONE[status]);

  const saveState = () =>
    run(
      "state",
      async () => {
        setSeller(await setAdminSellerState(id, stateDraft));
        setStateDraft("");
      },
      "State updated.",
    );

  const followersValue = followersDraft ?? String(seller.followerBoost ?? 0);
  const startingFollowers = Number(followersValue);
  const followersValid = followersValue !== "" && Number.isInteger(startingFollowers) && startingFollowers >= 0;

  function saveFollowers(event: React.FormEvent) {
    event.preventDefault();
    void run(
      "followers",
      async () => {
        setSeller(await setAdminSellerFollowers(id, startingFollowers));
        setFollowersDraft(null);
      },
      "Followers updated.",
    );
  }

  const reviewProduct = (product: Product, decision: "approved" | "rejected") =>
    run(`product-${product.id}`, () => saveProductReview(product.id, decision), `${product.name} ${decision}.`);

  async function remove() {
    if (!window.confirm(`Delete ${businessName} and all their products? This cannot be undone.`)) return;
    if (await run("delete", () => deleteSellerAdmin(id))) {
      useAdminStore.getState().forgetSellerProducts(id);
      router.replace(LIST_HREF);
    }
  }

  return (
    <div className="space-y-5">
      <ProfileHeader
        name={businessName}
        status={seller.status}
        verified={seller.status === "approved"}
        meta={["Seller", stateName(seller.state) || undefined, formatDate(seller.createdAt) && `Applied ${formatDate(seller.createdAt)}`]}
        cover={seller.shopFrontImage}
        phone={seller.phone ?? seller.whatsappNumber}
        whatsApp={seller.whatsappNumber}
        email={seller.email}
      />

      {seller.status === "pending" && (
        <DecisionCard
          text="Check the shop photo, identity and bank details, then decide. Approving lets them sell."
          busy={busy}
          onApprove={() => changeStatus("approved")}
          onReject={() => changeStatus("rejected")}
        />
      )}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Metric label="Sales" value={ordersLoaded ? formatNaira(sales) : "—"} hint="Before commission" icon={TrendingUp} />
        <Metric label="Orders" value={ordersLoaded ? orders.length : "—"} hint="With this seller's items" icon={ShoppingBag} />
        <Metric label="Products" value={products ? products.length : "—"} hint={toReview ? `${toReview} to review` : "Posted in their shop"} icon={Package} attention={toReview > 0} />
        <Metric label="Paid out" value={paidOut} hint={payouts ? `${stillToPay} still to pay` : "Sent to their bank"} icon={Banknote} />
      </div>

      <PillTabs<Tab>
        label="Seller profile sections"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "overview", label: "Overview" },
          { id: "products", label: "Products", count: products?.length },
          { id: "orders", label: "Orders", count: ordersLoaded ? orders.length : undefined },
          { id: "payouts", label: "Payouts", count: payouts?.length },
        ]}
      />

      {tab === "overview" && (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div className="space-y-5">
            <Card title="Business details">
              <DetailList>
                <Detail label="Business name" value={businessName} />
                <Detail label="Owner" value={seller.ownerName} />
                <Detail label="Phone" value={seller.phone} />
                <Detail label="WhatsApp" value={seller.whatsappNumber} />
                <Detail label="Email" value={seller.email} wide />
                <Detail label="Address" value={seller.businessAddress} wide />
                <Detail label="Sells" value={sellsText(seller)} wide />
                <Detail label="State" value={stateName(seller.state)} />
                <Detail label="Commission" value={`${seller.commissionPercent}%`} />
                <Detail label="Shop discount" value={seller.discount?.enabled ? `${seller.discount.percent}% off` : "Off"} />
                <Detail label="Applied" value={formatDate(seller.createdAt)} />
              </DetailList>
            </Card>
            <BankCard bank={seller.bank} />
          </div>

          <div className="space-y-5">
            <Card title="Followers">
              <p className="text-3xl font-extrabold tabular-nums">{followerTotal(seller).toLocaleString("en-NG")}</p>
              <p className="mt-1 text-sm text-[#6E6A63]">
                Shown on their shop. Real followers: {(seller.followerCount ?? 0).toLocaleString("en-NG")}.
              </p>
              <form onSubmit={saveFollowers} className="mt-4">
                <label className={labelClass}>
                  Starting followers
                  <input type="number" min={0} step={1} value={followersValue} onChange={(e) => setFollowersDraft(e.target.value)} className={inputClass} />
                </label>
                <button
                  type="submit"
                  disabled={busy !== null || !followersValid || startingFollowers === (seller.followerBoost ?? 0)}
                  className={`${secondaryButton} mt-2 w-full`}
                >
                  {busy === "followers" ? "Saving…" : "Save followers"}
                </button>
              </form>
            </Card>
            <IdentityCard selfie={seller.selfie} />
            <AccountCard
              deleteText="Deleting removes this seller and all their products. A seller with orders cannot be deleted, only suspended."
              deleting={busy === "delete"}
              disabled={busy !== null}
              onDelete={remove}
            >
              <div>
                <p className="text-[13px] font-semibold text-[#111111]">Change state</p>
                <StateSelect value={stateDraft} onChange={setStateDraft} />
                <button type="button" onClick={saveState} disabled={busy !== null || !stateDraft} className={`${secondaryButton} mt-2 w-full`}>
                  {busy === "state" ? "Saving…" : "Save state"}
                </button>
              </div>
              {seller.status === "approved" && (
                <button type="button" onClick={() => changeStatus("suspended")} disabled={busy !== null} className={`${dangerButton} w-full`}>
                  {busy === "suspended" ? "Saving…" : "Suspend seller"}
                </button>
              )}
              {(seller.status === "rejected" || seller.status === "suspended") && (
                <>
                  <button type="button" onClick={() => changeStatus("approved")} disabled={busy !== null} className={`${primaryButton} w-full`}>
                    {busy === "approved" ? "Saving…" : "Approve seller"}
                  </button>
                  <button type="button" onClick={() => changeStatus("pending")} disabled={busy !== null} className={`${secondaryButton} w-full`}>
                    {busy === "pending" ? "Saving…" : "Move back to pending"}
                  </button>
                </>
              )}
              {seller.status === "suspended" && (
                <button type="button" onClick={() => changeStatus("rejected")} disabled={busy !== null} className={`${dangerButton} w-full`}>
                  {busy === "rejected" ? "Saving…" : "Reject seller"}
                </button>
              )}
            </AccountCard>
          </div>
        </div>
      )}

      {tab === "products" && (
        <Card title="Products" count={products?.length}>
          {productError ? (
            <p role="alert" className="text-sm text-red-700">{productError}</p>
          ) : !products ? (
            <p role="status" className="text-sm text-[#6E6A63]">Loading products…</p>
          ) : products.length === 0 ? (
            <Empty icon={Package} title="No products yet" text="Products this seller posts will show here." />
          ) : (
            <ul className="divide-y divide-[#F0EDE7]">
              {products.map((product) => (
                <li key={product.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="relative h-16 w-14 shrink-0 overflow-hidden rounded-lg bg-[#EFEDE8]">
                      <Image src={product.images[0]?.url || "/images/placeholder-product.svg"} alt="" fill sizes="56px" className="object-cover" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[#111111]">{product.name}</p>
                      <p className="mt-0.5 text-sm text-[#5D5952]">
                        {formatNaira(product.priceKobo)} · {getProductTotalStock(product)} in stock
                      </p>
                      <p className="mt-0.5 text-xs text-[#6E6A63]">{product.isPublished ? "Live in shop" : "Not live"}</p>
                    </div>
                    {product.reviewStatus && <Pill tone={REVIEW[product.reviewStatus].tone}>{REVIEW[product.reviewStatus].label}</Pill>}
                  </div>
                  {product.reviewStatus === "pending" && (
                    <div className="flex gap-2 *:flex-1">
                      <button type="button" onClick={() => reviewProduct(product, "rejected")} disabled={busy !== null} className={dangerButton}>
                        Reject
                      </button>
                      <button type="button" onClick={() => reviewProduct(product, "approved")} disabled={busy !== null} className={primaryButton}>
                        Approve
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === "orders" && (
        <Card title="Orders" count={ordersLoaded ? orders.length : undefined}>
          {!ordersLoaded ? (
            <p role="status" className="text-sm text-[#6E6A63]">Loading orders…</p>
          ) : orders.length === 0 ? (
            <Empty icon={ShoppingBag} title="No orders yet" text="Orders with this seller's items will show here." />
          ) : (
            <AdminOrderList orders={orders} />
          )}
        </Card>
      )}

      {tab === "payouts" && <PayoutsCard payouts={payouts} error={payoutError} />}

      <Toast error={error} notice={notice} onClose={closeMessage} />
    </div>
  );
}
