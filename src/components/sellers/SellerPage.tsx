"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, Hourglass } from "lucide-react";
import { fetchMySeller } from "@/lib/sellers/client";
import { PartnerHeader } from "@/components/partner/ui";
import { Card, LoadProblem, MessagePanel, WorkspaceSkeleton } from "@/components/partner/workspace";
import { ShopPhotoCard } from "@/components/sellers/ShopPhotoCard";
import { useAccountStore } from "@/lib/store/account-store";
import type { Seller } from "@/types/store";
import { SellerApplyForm } from "@/components/sellers/SellerApplyForm";
import { SellLanding } from "@/components/sellers/landing/SellLanding";

export function SellerPage() {
  const router = useRouter();
  const isAdmin = useAccountStore((s) => s.isAdmin);
  const status = useAccountStore((s) => s.status);
  // Admins never see the seller page; they go to the admin dashboard.
  useEffect(() => {
    if (isAdmin) router.replace("/admin");
  }, [isAdmin, router]);
  const [seller, setSeller] = useState<Seller | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (status !== "signed_in") return;
    let active = true;
    fetchMySeller()
      .then((s) => {
        if (active) setSeller(s);
      })
      .catch((err: unknown) => {
        if (active) setLoadError(err instanceof Error ? err.message : "Could not load your account.");
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [status]);

  useEffect(() => {
    if (!isAdmin && seller?.status === "approved") router.replace("/sell/dashboard");
  }, [isAdmin, seller, router]);

  if (isAdmin) return null;

  // Visitors who are not signed in see the landing page that explains selling.
  if (status === "signed_out") return <SellLanding />;

  // Approved sellers work from their dashboard; this page is for applying and checking an application.
  if (status === "loading" || !loaded || seller?.status === "approved") return <WorkspaceSkeleton label="Loading your application" />;
  if (loadError) return <LoadProblem message={loadError} />;

  if (!seller) {
    return (
      <div className="space-y-6">
        <PartnerHeader
          eyebrow="Seller application"
          title="Sell on 9ja Boutique Stores"
          subtitle="Fill in your business details and bank account. Admin approves each seller before you can post products."
        />
        <SellerApplyForm onSubmitted={setSeller} />
      </div>
    );
  }

  const pending = seller.status === "pending";
  const rows: Array<[string, string | undefined]> = [
    ["Business name", seller.businessName],
    ["Business address", seller.businessAddress],
    ["Email", seller.email],
    ["Bank", seller.bank?.bankName],
    ["Account number", seller.bank?.accountNumber],
    ["Account name", seller.bank?.accountName],
    ["Applied on", new Date(seller.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })],
  ];

  return (
    <div className="space-y-5">
      <MessagePanel
        icon={pending ? Hourglass : CircleAlert}
        title={pending ? "Application received" : seller.status === "rejected" ? "Application not approved" : "Account suspended"}
        text={
          pending
            ? `${seller.businessName} is waiting for approval. We will contact you once it is reviewed.`
            : "Contact the store on WhatsApp for more details."
        }
      />
      <div className="mx-auto grid max-w-3xl items-start gap-4 md:grid-cols-2">
        <Card title="Your details">
          <dl className="space-y-3 text-sm">
            {rows
              .filter(([, value]) => !!value)
              .map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-[#6E6A63]">{label}</dt>
                  <dd className="font-medium break-words">{value}</dd>
                </div>
              ))}
          </dl>
        </Card>
        <ShopPhotoCard seller={seller} onChange={setSeller} />
      </div>
    </div>
  );
}
