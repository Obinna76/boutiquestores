"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ChevronDown, MapPin, SlidersHorizontal } from "lucide-react";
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

const linkBase = "shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap transition-colors";
const linkActive = "bg-brand text-white";
const linkIdle = "text-[#4D4942] hover:bg-[#EFFAF5] hover:text-[#0B5A40]";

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
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const [stateOpen, setStateOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftSize, setDraftSize] = useState("");
  const [draftColor, setDraftColor] = useState("");
  const [draftStock, setDraftStock] = useState(false);

  // Category pages exist both as /shop?category=shoes and /shop/shoes.
  const pathCategory = CATEGORIES.find((c) => pathname === `/shop/${c.slug}`)?.slug ?? null;
  const activeCategory = searchParams.get("category") ?? pathCategory;
  const rawState = searchParams.get("state");
  const activeState = rawState && isNigerianStateId(rawState) ? rawState : "";
  const rawSort = searchParams.get("sort") ?? "featured";
  const sort = SORT_OPTIONS.some((o) => o.value === rawSort) ? rawSort : "featured";
  const activeSize = searchParams.get("size") ?? "";
  const activeColor = searchParams.get("color") ?? "";
  const activeStock = searchParams.get("stock") === "1";
  const filterCount = [activeSize, activeColor, activeStock].filter(Boolean).length;
  const allActive = pathname === "/shop" && !activeCategory && !activeState;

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
        className="mx-auto flex h-13 max-w-7xl overscroll-x-contain items-center gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] sm:px-6 lg:px-10 [&::-webkit-scrollbar]:hidden"
      >
        <Link
          href="/shop"
          aria-current={allActive ? "page" : undefined}
          className={`${linkBase} ${allActive ? linkActive : linkIdle}`}
        >
          All
        </Link>

        <button
          type="button"
          onClick={() => setStateOpen(true)}
          aria-haspopup="dialog"
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap transition ${
            activeState
              ? "border-[#9FD4BF] bg-[#EFFAF5] text-[#0B5A40]"
              : "border-[#DED9D0] text-[#111111] hover:border-[#0F7A56] hover:bg-[#EFFAF5]"
          }`}
        >
          <MapPin className="h-3.5 w-3.5 text-[#0F7A56]" aria-hidden />
          {activeState ? `Location: ${stateName(activeState)}` : "Location"}
          <ChevronDown className="h-3.5 w-3.5" aria-hidden />
        </button>

        {CATEGORIES.map((category) => {
          const isActive = activeCategory === category.slug;
          return (
            <Link
              key={category.slug}
              href={`/shop?category=${category.slug}`}
              aria-current={isActive ? "page" : undefined}
              className={`${linkBase} ${isActive ? linkActive : linkIdle}`}
            >
              {SHORT_NAME[category.slug] ?? category.name}
            </Link>
          );
        })}

        {/* Filters and sort share one bordered control */}
        <div className="inline-flex shrink-0 items-center overflow-hidden rounded-full border border-[#DED9D0] text-sm font-semibold whitespace-nowrap">
          <button
            type="button"
            onClick={toggleFilters}
            aria-expanded={filterOpen}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[#111111] transition hover:bg-[#EFFAF5]"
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
          <label className="relative inline-flex items-center">
            <span className="sr-only">Sort products</span>
            <select
              value={sort}
              onChange={(e) => router.push(shopUrl({ sort: e.target.value === "featured" ? null : e.target.value }))}
              className="cursor-pointer appearance-none bg-transparent py-1.5 pr-8 pl-3.5 text-[#111111] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#0F7A56]"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  Sort: {option.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 h-3.5 w-3.5" aria-hidden />
          </label>
        </div>
      </nav>

      {filterOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setFilterOpen(false)} aria-hidden />
          <div
            role="dialog"
            aria-label="Filter products"
            className="absolute inset-x-0 top-full z-50 max-h-[70svh] overflow-y-auto border-b border-[#ECE8E1] bg-surface shadow-[0_18px_40px_rgba(0,0,0,0.08)]"
          >
            <div className="mx-auto grid max-w-7xl gap-6 px-4 py-5 sm:grid-cols-3 sm:px-6 lg:px-10">
              <div>
                <p className="text-sm font-bold text-[#111111]">Size</p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {sizes.map((size) => {
                    const selected = draftSize === size;
                    return (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setDraftSize(selected ? "" : size)}
                        aria-pressed={selected}
                        className={`min-w-11 rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
                          selected
                            ? "border-brand bg-brand text-white"
                            : "border-[#DED9D0] text-[#111111] hover:border-[#0F7A56] hover:bg-[#EFFAF5]"
                        }`}
                      >
                        {size}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-sm font-bold text-[#111111]">Colour</p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {colors.map((c) => {
                    const selected = draftColor === c.color;
                    return (
                      <button
                        key={c.color}
                        type="button"
                        onClick={() => setDraftColor(selected ? "" : c.color)}
                        aria-pressed={selected}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition ${
                          selected
                            ? "border-brand bg-brand text-white"
                            : "border-[#DED9D0] text-[#111111] hover:border-[#0F7A56] hover:bg-[#EFFAF5]"
                        }`}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-black/20"
                          style={{ backgroundColor: c.colorHex }}
                        />
                        {c.color}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div>
                  <p className="text-sm font-bold text-[#111111]">Availability</p>
                  <label className="mt-3 flex cursor-pointer items-center gap-2.5 text-sm font-medium text-[#111111]">
                    <input
                      type="checkbox"
                      checked={draftStock}
                      onChange={(e) => setDraftStock(e.target.checked)}
                      className="h-4 w-4 rounded border-[#DED9D0] accent-[#0F7A56]"
                    />
                    Show in-stock items only
                  </label>
                </div>
              </div>
            </div>
            {/* Stays in view while a long list of colours scrolls behind it */}
            <div className="sticky bottom-0 border-t border-[#ECE8E1] bg-surface">
              <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6 lg:px-10">
                <button
                  type="button"
                  onClick={applyFilters}
                  className="h-11 flex-1 rounded-full bg-brand px-7 text-sm font-semibold text-white transition hover:bg-brand-hover sm:flex-none"
                >
                  Apply filters
                </button>
                <button
                  type="button"
                  onClick={clearFilters}
                  className="h-11 rounded-full px-5 text-sm font-semibold text-[#0B5A40] transition hover:bg-[#EFFAF5]"
                >
                  Clear
                </button>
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
            router.push(shopUrl({ state: id || null }));
          }}
          onClose={() => setStateOpen(false)}
        />
      )}
    </section>
  );
}
