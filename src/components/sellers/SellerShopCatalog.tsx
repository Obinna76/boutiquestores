"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { AudienceTabs } from "@/components/shop/AudienceTabs";
import { ProductCard } from "@/components/shop/ProductCard";
import { ProductFilterPanel, type ProductFilterValue } from "@/components/shop/ProductFilterPanel";
import { ProductTypeLinks } from "@/components/shop/ProductTypeLinks";
import { ProductImage } from "@/components/shop/ProductImage";
import { DashMotion } from "@/components/ui/motion";
import { optimizedImageUrl } from "@/lib/cloudinary/image";
import { CATEGORY_TONES } from "@/lib/constants/category-tones";
import { CATEGORIES } from "@/lib/constants/store";
import { filterAndSortProducts, getUniqueColors, getUniqueSizes, type CatalogSortOption } from "@/lib/utils/catalog";
import { audienceTabs, categoryAudience, isShopAudience, listingTitle, type AudienceTarget, type ShopAudience } from "@/lib/utils/audience";
import { parseProductType, typesForCategory } from "@/lib/constants/product-types";
import type { CategorySlug, Product, ProductType } from "@/types/store";

type CategoryFilter = CategorySlug | "all";

const SORTS: Array<{ value: CatalogSortOption; label: string }> = [
  { value: "featured", label: "Featured" },
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
];

interface CatalogProps {
  products: Product[];
  /** Shown on the "All items" card. */
  shopImageUrl: string;
}

/** A seller's products with category cards that filter them. The choice is kept in the URL so it can be shared. */
export function SellerShopCatalog(props: CatalogProps) {
  const params = useSearchParams();
  const category = CATEGORIES.find((c) => c.slug === params.get("category"))?.slug;
  const audience = params.get("for");

  return (
    <SellerShopCatalogView
      {...props}
      search={params.toString()}
      category={category ?? "all"}
      audience={isShopAudience(audience) ? audience : undefined}
      productType={parseProductType(params.get("type"), category ?? "all")}
      filters={{
        size: params.get("size") ?? "",
        color: params.get("color") ?? "",
        inStockOnly: params.get("stock") === "1",
      }}
      sort={SORTS.find((s) => s.value === params.get("sort"))?.value ?? "featured"}
    />
  );
}

/** Also used on its own as the first paint, before the URL's filters are known. */
export function SellerShopCatalogView({
  products,
  shopImageUrl,
  category,
  audience: requestedAudience,
  productType,
  sort,
  filters = { size: "", color: "", inStockOnly: false },
  search = "",
}: CatalogProps & {
  filters?: ProductFilterValue;
  category: CategoryFilter;
  audience?: ShopAudience;
  productType?: ProductType;
  sort: CatalogSortOption;
  /** The address's current query, so tab links keep the other filters. */
  search?: string;
}) {
  // Women's Wear and Men's Wear already say who they are for.
  const audience = categoryAudience(category) ? undefined : requestedAudience;
  const [filterOpen, setFilterOpen] = useState(false);
  const filterCount = [filters.size, filters.color, filters.inStockOnly].filter(Boolean).length;
  const variants = products.flatMap((p) => p.variants);
  // Every category and side that matches the filters, so each tab can show its own count.
  const matching = filterAndSortProducts(products, {
    size: filters.size || undefined,
    color: filters.color || undefined,
    inStockOnly: filters.inStockOnly,
  });
  const onSide = filterAndSortProducts(matching, { category, audience, sort });
  const shown = filterAndSortProducts(onSide, { productType, sort });
  // Only the types this seller has, so a small shop is not full of empty choices.
  const types = typesForCategory(category)
    .filter((t) => t.slug === productType || products.some((p) => p.category === category && p.productType === t.slug))
    .map((t) => ({ ...t, count: onSide.filter((p) => p.productType === t.slug).length }));
  const typeHrefs = Object.fromEntries([
    ["all", filterUrl(search, { type: undefined })],
    ...types.map((t) => [t.slug, filterUrl(search, { type: t.slug })]),
  ]);
  const heading = category === "all" && !audience ? "All items" : listingTitle(category, audience, productType);
  const tabs = audienceTabs(productType ? filterAndSortProducts(matching, { productType }) : matching, category, (target) => filterUrl(search, targetFilters(target)));

  const tiles = [
    { slug: "all" as const, name: "All items", imageUrl: shopImageUrl, count: products.length, tone: "bg-brand text-white" },
    ...CATEGORIES.flatMap(({ slug, name }) => {
      const items = products.filter((p) => p.category === slug);
      if (items.length === 0) return [];
      const imageUrl = items.find((p) => p.images[0]?.url)?.images[0].url ?? "/images/placeholder-product.svg";
      const { card, text } = CATEGORY_TONES[slug];
      return [{ slug, name, imageUrl, count: items.length, tone: `${card} ${text}` }];
    }),
  ];

  return (
    <DashMotion>
      <section aria-labelledby="seller-categories-heading">
        <h2 id="seller-categories-heading" className="font-sans text-xl font-extrabold tracking-tight text-[#111111] sm:text-2xl">
          Shop by category
        </h2>
        <div className="-mx-4 mt-3 flex gap-3 overflow-x-auto px-4 py-1.5 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-4 sm:gap-4 sm:overflow-visible sm:px-0 lg:grid-cols-6 [&::-webkit-scrollbar]:hidden">
          {tiles.map((tile) => {
            const active = tile.slug === category;
            return (
              <button
                key={tile.slug}
                type="button"
                aria-pressed={active}
                onClick={() => openFilter({ ...CLEAR_ALL, category: tile.slug === "all" ? undefined : tile.slug })}
                className={`group flex w-[30%] shrink-0 flex-col items-center rounded-2xl p-3 text-center transition hover:-translate-y-0.5 active:scale-[0.98] sm:w-auto sm:p-4 ${tile.tone} ${
                  active ? "ring-2 ring-[#0F7A56] ring-offset-2" : ""
                }`}
              >
                <span className="relative block aspect-square w-full max-w-28 overflow-hidden rounded-full bg-white ring-4 ring-white/70">
                  <ProductImage
                    src={optimizedImageUrl(tile.imageUrl, 400)}
                    alt=""
                    sizes="(max-width: 640px) 30vw, 112px"
                    className="object-cover transition-transform duration-500 group-hover:scale-110"
                  />
                </span>
                <span className="mt-3 font-sans text-xs font-bold sm:text-base">{tile.name}</span>
                <span className="mt-0.5 text-[11px] font-medium sm:text-xs">
                  {tile.count} {tile.count === 1 ? "item" : "items"}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="seller-items-heading" className="mt-8 sm:mt-10">
        <div aria-live="polite">
          <h2 id="seller-items-heading" className="font-sans text-xl font-extrabold tracking-tight text-[#111111] sm:text-2xl">
            {heading}
          </h2>
          <p className="mt-0.5 text-sm text-[#5D5952]">
            {shown.length} {shown.length === 1 ? "item" : "items"}
          </p>
        </div>

        {/* Stays directly under the top nav while the items scroll. The filter panel is inside so it always opens in view. */}
        <div className="sticky top-[var(--header-h,8rem)] z-30 mt-2 bg-surface py-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <AudienceTabs
              tabs={tabs}
              active={categoryAudience(category) ?? audience}
              onSelect={(target) => openFilter(targetFilters(target))}
            />

            {/* Filters and sort share one bordered control, as on the shop page. */}
            <div className="inline-flex h-12 items-center overflow-hidden rounded-full border border-[#CBE9DD] bg-white text-sm font-semibold whitespace-nowrap text-[#0B5A40]">
              <button
                type="button"
                onClick={() => setFilterOpen((open) => !open)}
                aria-expanded={filterOpen}
                aria-controls="seller-filters"
                className="inline-flex h-full items-center gap-2 pr-4 pl-5 transition hover:bg-[#EFFAF5]"
              >
                <SlidersHorizontal className="h-4 w-4" aria-hidden />
                Filters
                {filterCount > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-lime px-1 text-xs font-bold text-brand">
                    {filterCount}
                    <span className="sr-only"> active</span>
                  </span>
                )}
              </button>
              <span className="h-5 w-px bg-[#CBE9DD]" aria-hidden />
              <div className="relative h-full">
                <select
                  aria-label="Sort items"
                  value={sort}
                  onChange={(event) => changeSort(event.target.value)}
                  className="h-full cursor-pointer appearance-none bg-transparent pr-10 pl-4 transition hover:bg-[#EFFAF5] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#0F7A56]"
                >
                  {SORTS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-4 h-4 w-4 -translate-y-1/2" />
              </div>
            </div>
          </div>

          {filterOpen && (
            <div
              id="seller-filters"
              role="group"
              aria-label="Filter items"
              className="mt-3 max-h-[min(70svh,calc(100svh-var(--header-h,8rem)-9rem))] overflow-y-auto rounded-3xl border border-[#CBE9DD] bg-surface"
            >
              <ProductFilterPanel
                sizes={getUniqueSizes(variants)}
                colors={getUniqueColors(variants)}
                value={filters}
                onApply={({ size, color, inStockOnly }) => {
                  setFilterOpen(false);
                  openFilter({ size: size || undefined, color: color || undefined, stock: inStockOnly ? "1" : undefined });
                }}
              />
            </div>
          )}
        </div>

        {types.length > 0 && (
          <div className="mt-1">
            <ProductTypeLinks types={types} active={productType} hrefFor={typeHrefs} onSelect={(type) => openFilter({ type })} />
          </div>
        )}

        {shown.length === 0 && (
          <div className="mt-5 rounded-3xl border border-[#CBE9DD] bg-[#EFFAF5] px-6 py-12 text-center">
            <p className="font-sans text-lg font-bold text-[#111111]">
              {filterCount > 0 ? "No items match your filters" : `No ${heading.toLowerCase()} from this seller yet`}
            </p>
            <button
              type="button"
              onClick={() => openFilter(CLEAR_ALL)}
              className="mt-5 inline-flex h-12 items-center rounded-full bg-brand px-7 text-sm font-semibold text-white transition hover:bg-brand-hover"
            >
              See all items
            </button>
          </div>
        )}

        {/* Animates when the filter changes, not on first load. */}
        <AnimatePresence initial={false} mode="popLayout">
          <motion.div
            key={`${category}-${audience}-${productType}-${sort}-${filters.size}-${filters.color}-${filters.inStockOnly}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-5 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-6 sm:gap-y-10 md:grid-cols-3 lg:grid-cols-4"
          >
            {shown.map((product) => (
              <ProductCard key={product.id} product={product} showQuickSelect />
            ))}
          </motion.div>
        </AnimatePresence>
      </section>
    </DashMotion>
  );
}

type FilterChanges = Partial<Record<"category" | "for" | "type" | "size" | "color" | "stock" | "sort", string | undefined>>;

/** Everything except the sort order. */
const CLEAR_ALL: FilterChanges = { category: undefined, for: undefined, type: undefined, size: undefined, color: undefined, stock: undefined };

function targetFilters({ category, audience }: AudienceTarget): FilterChanges {
  return { category: category === "all" ? undefined : category, for: audience };
}

/** The query part of this page's address with some filters changed. An undefined value removes that filter. */
function filterUrl(search: string, changes: FilterChanges): string {
  const params = new URLSearchParams(search);
  for (const [key, value] of Object.entries(changes)) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  return `?${params.toString()}`;
}

/** Next.js keeps useSearchParams in step with history calls, so no reload is needed and Back undoes the choice. */
function openFilter(changes: FilterChanges) {
  const query = filterUrl(window.location.search, changes);
  // Tapping the choice that is already on should not add an extra Back step.
  if (query === `?${new URLSearchParams(window.location.search)}`) return;
  window.history.pushState(null, "", query === "?" ? window.location.pathname : query);
}

/** Changing the order does not add a Back step. */
function changeSort(sort: string) {
  const query = filterUrl(window.location.search, { sort: sort === "featured" ? undefined : sort });
  window.history.replaceState(null, "", query === "?" ? window.location.pathname : query);
}
