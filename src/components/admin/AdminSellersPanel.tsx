"use client";

import { adminPath } from "@/lib/utils/admin-path";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Ban, CheckCircle2, Clock, Store } from "lucide-react";
import { AccountStatusPill } from "@/components/admin/AdminProfile";
import { PageHead } from "@/components/partner/workspace";
import { DashStat } from "@/components/ui/dashboard-cards";
import { DashLoading, Stagger, StaggerItem } from "@/components/ui/motion";
import { followerTotal } from "@/lib/sellers/follower-total";
import { fetchAdminSellers } from "@/lib/sellers/client";
import type { Product, Seller, SellerStatus } from "@/types/store";

const FILTERS: Array<SellerStatus | "all"> = ["all", "approved", "rejected", "suspended", "pending"];

interface Props {
  products?: Product[];
  /** Shown under the title, e.g. refunds waiting. */
  notice?: ReactNode;
}

export function AdminSellersPanel({ products = [], notice }: Props) {
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<SellerStatus | "all">("all");

  useEffect(() => {
    fetchAdminSellers()
      .then(setSellers)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load sellers."))
      .finally(() => setLoading(false));
  }, []);

  const visible = useMemo(
    () => (filter === "all" ? sellers : sellers.filter((s) => s.status === filter)),
    [sellers, filter],
  );

  const productCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const product of products) {
      if (!product.sellerId) continue;
      counts.set(product.sellerId, (counts.get(product.sellerId) ?? 0) + 1);
    }
    return counts;
  }, [products]);

  return (
    <div className="space-y-5">
      <PageHead title="Sellers" subtitle="Review applications and manage the shops selling on the store." />

      {notice}

      <Stagger className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <StaggerItem className="h-full">
          <DashStat label="All sellers" value={loading ? "—" : sellers.length} hint="Everyone who applied" icon={Store} tone="plain" onClick={() => setFilter("all")} />
        </StaggerItem>
        <StaggerItem className="h-full">
          <DashStat label="Approved" value={loading ? "—" : sellers.filter((s) => s.status === "approved").length} hint="Can sell now" icon={CheckCircle2} tone="plain" selected={filter === "approved"} onClick={() => setFilter(filter === "approved" ? "all" : "approved")} />
        </StaggerItem>
        <StaggerItem className="h-full">
          <DashStat label="Pending" value={loading ? "—" : sellers.filter((s) => s.status === "pending").length} hint="Waiting for your decision" icon={Clock} tone="attention" selected={filter === "pending"} onClick={() => setFilter(filter === "pending" ? "all" : "pending")} />
        </StaggerItem>
        <StaggerItem className="h-full">
          <DashStat label="Suspended" value={loading ? "—" : sellers.filter((s) => s.status === "suspended").length} hint="Stopped from selling" icon={Ban} tone="plain" selected={filter === "suspended"} onClick={() => setFilter(filter === "suspended" ? "all" : "suspended")} />
        </StaggerItem>
      </Stagger>

      <div className="flex flex-wrap items-center gap-1.5">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`inline-flex items-center justify-center rounded-full px-4 h-10 text-sm font-semibold capitalize transition ${
              filter === f ? "bg-brand text-white" : "bg-white text-[#111111] ring-1 ring-[#DED9D0] ring-inset hover:ring-brand"
            }`}
          >
            {f} ({f === "all" ? sellers.length : sellers.filter((s) => s.status === f).length})
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {loading && <DashLoading label="Loading sellers" />}
      {!loading && visible.length === 0 && (
        <p className="rounded-2xl border border-[#E9E5DC] bg-white px-4 py-10 text-center text-sm text-[#6E6A63]">
          No sellers here yet.
        </p>
      )}

      <ul className="space-y-3">
        {visible.map((seller) => {
          const productCount = productCounts.get(seller.id) ?? 0;
          return (
            <li key={seller.id}>
              <Link
                href={adminPath(`/sellers/${encodeURIComponent(seller.id)}`)}
                className="group flex items-center gap-4 rounded-2xl border border-[#E9E5DC] bg-white p-4 shadow-[0_1px_2px_rgba(17,17,17,0.04)] transition hover:border-[#9FD4BF] hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                <span className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl bg-[#EFEDE8] sm:w-24">
                  <Image src={seller.shopFrontImage.url} alt="" fill sizes="96px" className="object-cover" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="max-w-full truncate text-sm font-bold text-[#111111]">{seller.businessName}</span>
                    <AccountStatusPill status={seller.status} />
                  </span>
                  <span className="mt-0.5 block truncate text-sm text-[#5D5952]">{seller.businessAddress}</span>
                  <span className="mt-0.5 block truncate text-xs text-[#6E6A63]">
                    {productCount} {productCount === 1 ? "product" : "products"} · {followerTotal(seller).toLocaleString("en-NG")}{" "}
                    {followerTotal(seller) === 1 ? "follower" : "followers"} · {seller.email}
                  </span>
                </span>
                <span className="hidden shrink-0 text-sm font-semibold text-[#0F6A4B] group-hover:underline sm:block">View profile</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
