"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { CATEGORIES } from "@/lib/constants/store";
import { ProductFilterPanel, type ColorOption, type ProductFilterValue } from "@/components/shop/ProductFilterPanel";

const SORT_OPTIONS = [
  { value: "featured", label: "Featured" },
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
];

/**
 * Filters and sort as one visible control for phones, shown under the shop tabs.
 * The same settings live in the top bar on larger screens; both update the shop URL.
 * Must render inside a Suspense boundary (it reads the URL).
 */
export function ShopFilterSort({ sizes, colors, className = "" }: { sizes: string[]; colors: ColorOption[]; className?: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const [filterOpen, setFilterOpen] = useState(false);

  const pathCategory = CATEGORIES.find((c) => pathname === `/shop/${c.slug}`)?.slug ?? null;
  const rawSort = searchParams.get("sort") ?? "featured";
  const sort = SORT_OPTIONS.some((o) => o.value === rawSort) ? rawSort : "featured";
  const activeSize = searchParams.get("size") ?? "";
  const activeColor = searchParams.get("color") ?? "";
  const activeStock = searchParams.get("stock") === "1";
  const filterCount = [activeSize, activeColor, activeStock].filter(Boolean).length;

  /** Keeps the current parameters and changes only the ones given. A null value removes that parameter. */
  function shopUrl(changes: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    if (pathCategory && !params.has("category")) params.set("category", pathCategory);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) params.delete(key);
      else params.set(key, value);
    }
    const query = params.toString();
    return query ? `/shop?${query}` : "/shop";
  }

  function applyFilters({ size, color, inStockOnly }: ProductFilterValue) {
    setFilterOpen(false);
    router.push(shopUrl({ size: size || null, color: color || null, stock: inStockOnly ? "1" : null }));
  }

  return (
    <div className={`relative inline-flex items-center overflow-hidden rounded-full border border-[#DED9D0] bg-white text-sm font-semibold whitespace-nowrap ${className}`}>
      <button
        type="button"
        onClick={() => setFilterOpen((open) => !open)}
        aria-expanded={filterOpen}
        className="inline-flex h-10 items-center gap-1.5 px-4 text-[#111111] transition hover:bg-[#EFFAF5]"
      >
        <SlidersHorizontal className="h-3.5 w-3.5 text-[#0F7A56]" aria-hidden />
        Filters
        {filterCount > 0 && (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-lime px-1 text-xs font-bold text-brand">
            {filterCount}
            <span className="sr-only"> active</span>
          </span>
        )}
      </button>
      <span className="h-4 w-px bg-[#DED9D0]" aria-hidden />
      <label className="relative inline-flex h-10 items-center">
        <span className="sr-only">Sort products</span>
        <select
          value={sort}
          onChange={(e) => router.push(shopUrl({ sort: e.target.value === "featured" ? null : e.target.value }))}
          className="h-10 cursor-pointer appearance-none bg-transparent pr-8 pl-3.5 text-[#111111] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#0F7A56]"
        >
          {SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              Sort: {option.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 h-3.5 w-3.5" aria-hidden />
      </label>

      {filterOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setFilterOpen(false)} aria-hidden />
          <div
            role="dialog"
            aria-label="Filter products"
            className="fixed inset-x-0 top-[var(--header-h,8rem)] z-50 max-h-[70svh] overflow-y-auto border-b border-[#ECE8E1] bg-surface shadow-[0_18px_40px_rgba(0,0,0,0.08)]"
          >
            <ProductFilterPanel
              sizes={sizes}
              colors={colors}
              value={{ size: activeSize, color: activeColor, inStockOnly: activeStock }}
              onApply={applyFilters}
            />
          </div>
        </>
      )}
    </div>
  );
}
