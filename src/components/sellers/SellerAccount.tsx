"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Banknote, LogOut, Package, Pencil, ShoppingBag, TrendingUp, UserRound } from "lucide-react";
import { BankCard, Detail, DetailList, IdentityCard, ProfileHeader, formatDate } from "@/components/admin/AdminProfile";
import { sellsText } from "@/components/admin/AdminSellerDetail";
import { BusinessAuthCard } from "@/components/partner/BusinessAuthCard";
import { Card, LoadProblem, MessagePanel, Metric, WorkspaceSkeleton, secondaryButton } from "@/components/partner/workspace";
import { logOut } from "@/lib/firebase/account";
import { stateName } from "@/lib/constants/nigeria-states";
import { fetchMyPayouts } from "@/lib/payouts/client";
import { fetchMySeller, fetchSellerOrders, fetchSellerProducts } from "@/lib/sellers/client";
import { followerTotal } from "@/lib/sellers/follower-total";
import { countsAsSale } from "@/lib/sellers/order-view";
import { isStoreSeller } from "@/lib/sellers/store-seller";
import { useAccountStore } from "@/lib/store/account-store";
import { formatNaira } from "@/lib/utils/currency";
import type { Seller } from "@/types/store";

const signOutButton =
  "flex h-12 w-full items-center justify-center gap-2 rounded-full bg-rose-50 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700";

function SignOut() {
  return (
    <button type="button" onClick={() => void logOut()} className={signOutButton}>
      <LogOut className="h-4 w-4" aria-hidden />
      Sign out
    </button>
  );
}

/** The seller's profile page: everything the store holds about them, and sign out. */
export function SellerAccount() {
  const status = useAccountStore((s) => s.status);
  const [seller, setSeller] = useState<Seller | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status !== "signed_in") return;
    let active = true;
    fetchMySeller()
      .then((s) => active && setSeller(s))
      .catch((err: unknown) => active && setError(err instanceof Error ? err.message : "Could not load your details."))
      .finally(() => active && setLoaded(true));
    return () => {
      active = false;
    };
  }, [status]);

  if (status === "signed_out") return <BusinessAuthCard businessType="seller" />;
  if (!loaded) return <WorkspaceSkeleton label="Loading your profile" />;

  if (!seller) {
    return (
      <div className="mx-auto max-w-md space-y-4">
        {error ? <LoadProblem message={error} /> : <MessagePanel icon={UserRound} title="No profile yet" text="Your profile appears here after you apply." />}
        <SignOut />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <ProfileHeader
        name={seller.businessName}
        status={seller.status}
        verified={seller.status === "approved"}
        meta={["Seller", stateName(seller.state) || undefined, formatDate(seller.createdAt) && `Joined ${formatDate(seller.createdAt)}`]}
        cover={seller.shopFrontImage}
      />
      <Link href="/sell/settings" className={`${secondaryButton} w-full`}>
        <Pencil className="h-4 w-4" aria-hidden />
        Edit details
      </Link>

      {seller.status === "approved" && <Totals paid={!isStoreSeller(seller.id)} />}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card title="Business details" fold>
            <DetailList>
              <Detail label="Business name" value={seller.businessName} />
              <Detail label="Owner" value={seller.ownerName} />
              <Detail label="Phone" value={seller.phone} />
              <Detail label="WhatsApp" value={seller.whatsappNumber} />
              <Detail label="Email" value={seller.email} wide />
              <Detail label="Address" value={seller.businessAddress} wide />
              <Detail label="Sells" value={sellsText(seller)} wide />
              <Detail label="State" value={stateName(seller.state)} />
              <Detail label="Commission" value={`${seller.commissionPercent}%`} />
              <Detail label="Shop discount" value={seller.discount?.enabled ? `${seller.discount.percent}% off` : "Off"} />
              <Detail label="Followers" value={followerTotal(seller).toLocaleString("en-NG")} />
            </DetailList>
          </Card>
          {!isStoreSeller(seller.id) && <BankCard bank={seller.bank} />}
        </div>
        {!isStoreSeller(seller.id) && <IdentityCard selfie={seller.selfie} endpoint="/api/sellers/selfie" />}
      </div>

      <SignOut />
    </div>
  );
}

/** The same numbers the admin sees. A dash shows while one is loading or when it did not load. */
function Totals({ paid }: { paid: boolean }) {
  const [sales, setSales] = useState<{ kobo: number; orders: number } | null>(null);
  const [products, setProducts] = useState<number | null>(null);
  const [paidKobo, setPaidKobo] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    const leaveDash = () => {};
    fetchSellerOrders()
      .then(({ orders }) => active && setSales({ kobo: orders.filter(countsAsSale).reduce((sum, o) => sum + o.itemsSubtotalKobo, 0), orders: orders.length }))
      .catch(leaveDash);
    fetchSellerProducts()
      .then((list) => active && setProducts(list.length))
      .catch(leaveDash);
    fetchMyPayouts()
      .then((list) => active && setPaidKobo(list.filter((p) => p.status === "paid").reduce((sum, p) => sum + p.amountKobo, 0)))
      .catch(leaveDash);
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <Metric label="Sales" value={sales ? formatNaira(sales.kobo) : "—"} hint="Before commission" icon={TrendingUp} />
      <Metric label="Orders" value={sales ? sales.orders : "—"} hint="With your items" icon={ShoppingBag} href="/sell/dashboard?tab=orders" />
      <Metric label="Products" value={products ?? "—"} hint="In your shop" icon={Package} href="/sell/shop" />
      {paid && <Metric label="Paid out" value={paidKobo === null ? "—" : formatNaira(paidKobo)} hint="See payouts" icon={Banknote} href="/sell/settings?section=payouts" />}
    </div>
  );
}
