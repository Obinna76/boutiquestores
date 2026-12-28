"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { CATEGORIES } from "@/lib/constants/store";
import { isNigerianStateId, stateName } from "@/lib/constants/nigeria-states";
import { StateSelectModal } from "@/components/shop/StateSelectModal";

export interface ColorOption {
  color: string;
  colorHex: string;
}

interface CategoryStripProps {
  sizes: string[];
  colors: ColorOption[];
}

const SHORT_NAME: Record<string, string> = {
  "womens-wear": "Women",
  "mens-wear": "Men",
};

const linkBase =
  "relative shrink-0 whitespace-nowrap py-1 font-display text-[11px] font-semibold tracking-[0.16em] uppercase transition-colors duration-200 after:absolute after:-bottom-0.5 after:left-0 after:h-px after:bg-[#111111] after:transition-all after:duration-300 sm:text-xs";

const SORT_OPTIONS = [
  { value: "featured", label: "Featured" },
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
];

/**
 * Shop shortcuts in the top bar: All, Location, the categories, then one grouped Filters + Sort control.
 * Filters open a panel in place; applying it updates the shop URL. Scrolls sideways on small screens.
 * Must render inside a Suspense boundary (it reads the URL).
 */
export function CategoryStrip({ sizes, colors }: CategoryStripProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [stateOpen, setStateOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftSize, setDraftSize] = useState("");
  const [draftColor, setDraftColor] = useState("");
  const [draftStock, setDraftStock] = useState(false);

  const activeCategory = searchParams.get("category");
  const rawState = searchParams.get("state");
  const activeState = rawState && isNigerianStateId(rawState) ? rawState : "";
  const rawSort = searchParams.get("sort") ?? "featured";
  const sort = SORT_OPTIONS.some((o) => o.value === rawSort) ? rawSort : "featured";
  const activeSize = searchParams.get("size") ?? "";
  const activeColor = searchParams.get("color") ?? "";
  const activeStock = searchParams.get("stock") === "1";
  const filtersActive = Boolean(activeSize || activeColor || activeStock);
  const allActive = !activeCategory && !activeState;

  // Shop shortcuts only appear on the shop pages.
  if (!pathname.startsWith("/shop")) return null;

  /** Keeps the current parameters and changes only the ones given. A null value removes that parameter. */
  function shopUrl(changes: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) params.delete(key);
      else params.set(key, value);
    }
    const query = params.toString();
    return query ? `/shop?${query}` : "/shop";
  }

  function toggleFilters() {
    if (!filterOpen) {
      setDraftSize(activeSize);
      setDraftColor(activeColor);
      setDraftStock(activeStock);
    }
    setFilterOpen((open) => !open);
  }

  function applyFilters() {
    setFilterOpen(false);
    router.push(
      shopUrl({
        size: draftSize || null,
        color: draftColor || null,
        stock: draftStock ? "1" : null,
      }),
    );
  }

  function clearFilters() {
    setDraftSize("");
    setDraftColor("");
    setDraftStock(false);
    setFilterOpen(false);
    router.push(shopUrl({ size: null, color: null, stock: null }));
  }

  return (
    <section id="categories" className="relative bg-surface">
      <nav
        aria-label="Shop by category and location"
        className="mx-auto flex h-11 max-w-7xl overscroll-x-contain items-center gap-6 overflow-x-auto px-4 [scrollbar-width:none] sm:px-6 lg:px-10 [&::-webkit-scrollbar]:hidden"
      >
        <Link
          href="/shop"
          aria-current={allActive ? "page" : undefined}
          className={`${linkBase} ${allActive ? "text-[#111111] after:w-full" : "text-[#4D4942] after:w-0 hover:text-[#111111] hover:after:w-full"}`}
        >
          All
        </Link>

        <button
          type="button"
          onClick={() => setStateOpen(true)}
          aria-haspopup="dialog"
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold whitespace-nowrap transition sm:text-xs ${
            activeState
              ? "border-[#111111] bg-[#111111] text-white"
              : "border-[#DED9D0] text-[#111111] hover:border-[#111111]"
          }`}
        >
          {activeState ? `Location: ${stateName(activeState)}` : "Location"}
          <ChevronDown className="h-3 w-3" aria-hidden />
        </button>

        {CATEGORIES.map((category) => {
          const isActive = activeCategory === category.slug;
          return (
            <Link
              key={category.slug}
              href={`/shop?category=${category.slug}`}
              aria-current={isActive ? "page" : undefined}
              className={`${linkBase} ${isActive ? "text-[#111111] after:w-full" : "text-[#4D4942] after:w-0 hover:text-[#111111] hover:after:w-full"}`}
            >
              {SHORT_NAME[category.slug] ?? category.name}
            </Link>
          );
        })}

        {/* Filters and sort share one bordered control */}
        <div className="inline-flex shrink-0 items-center overflow-hidden rounded-full border border-[#DED9D0] text-[11px] font-semibold whitespace-nowrap sm:text-xs">
          <button
            type="button"
            onClick={toggleFilters}
            aria-expanded={filterOpen}
            className={`inline-flex items-center gap-1.5 px-3 py-1 transition hover:bg-[#F7F5F2] ${
              filtersActive ? "text-[#111111] underline underline-offset-4" : "text-[#111111]"
            }`}
          >
            <SlidersHorizontal className="h-3 w-3" aria-hidden />
            Filters
          </button>
          <span className="h-4 w-px bg-[#DED9D0]" aria-hidden />
          <label className="relative inline-flex items-center">
            <span className="sr-only">Sort products</span>
            <select
              value={sort}
              onChange={(e) => router.push(shopUrl({ sort: e.target.value === "featured" ? null : e.target.value }))}
              className="cursor-pointer appearance-none bg-transparent py-1 pr-6 pl-3 text-[#111111] focus:outline-none"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  Sort: {option.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 h-3 w-3" aria-hidden />
          </label>
        </div>
      </nav>

      {filterOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setFilterOpen(false)} aria-hidden />
          <div
            role="dialog"
            aria-label="Filter products"
            className="absolute inset-x-0 top-full z-50 border-b border-[#ECE8E1] bg-surface shadow-[0_18px_40px_rgba(0,0,0,0.08)]"
          >
            <div className="mx-auto grid max-w-7xl gap-6 px-4 py-5 sm:grid-cols-3 sm:px-6 lg:px-10">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.16em] text-[#6E6A63] uppercase">Size</p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {sizes.map((size) => {
                    const selected = draftSize === size;
                    return (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setDraftSize(selected ? "" : size)}
                        aria-pressed={selected}
                        className={`rounded-[4px] border px-3 py-1.5 text-xs font-semibold transition ${
                          selected ? "border-[#111111] bg-[#111111] text-white" : "border-[#DED9D0] text-[#111111] hover:border-[#111111]"
                        }`}
                      >
                        {size}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-[11px] font-semibold tracking-[0.16em] text-[#6E6A63] uppercase">Color</p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {colors.map((c) => {
                    const selected = draftColor === c.color;
                    return (
                      <button
                        key={c.color}
                        type="button"
                        onClick={() => setDraftColor(selected ? "" : c.color)}
                        aria-pressed={selected}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                          selected ? "border-[#111111] bg-[#111111] text-white" : "border-[#DED9D0] text-[#111111] hover:border-[#111111]"
                        }`}
                      >
                        <span className="h-2.5 w-2.5 rounded-full border border-black/20" style={{ backgroundColor: c.colorHex }} />
                        {c.color}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col justify-between gap-4">
                <div>
                  <p className="text-[11px] font-semibold tracking-[0.16em] text-[#6E6A63] uppercase">Availability</p>
                  <label className="mt-3 flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#111111]">
                    <input
                      type="checkbox"
                      checked={draftStock}
                      onChange={(e) => setDraftStock(e.target.checked)}
                      className="h-4 w-4 rounded border-[#DED9D0] accent-[#111111]"
                    />
                    Show in-stock items only
                  </label>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={applyFilters}
                    className="rounded-full bg-[#111111] px-5 py-2 text-xs font-semibold text-white transition hover:bg-[#2A2A2A]"
                  >
                    Apply filters
                  </button>
                  <button type="button" onClick={clearFilters} className="text-xs font-semibold text-[#111111] underline underline-offset-4">
                    Clear
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {stateOpen && (
        <StateSelectModal
          selectedId={activeState}
          onSelect={(id) => {
            setStateOpen(false);
            router.push(shopUrl({ state: id }));
          }}
          onClose={() => setStateOpen(false)}
        />
      )}
    </section>
  );
}
