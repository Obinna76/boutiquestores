import Link from "next/link";
import { Suspense } from "react";
import { SearchX, X } from "lucide-react";
import { CATEGORIES } from "@/lib/constants/store";
import { stateName } from "@/lib/constants/nigeria-states";
import { filterAndSortProducts, getUniqueColors, getUniqueSizes, type CatalogSortOption } from "@/lib/utils/catalog";
import { audienceTabs, categoryAudience, listingTitle, shopCategoryHref, type ShopAudience } from "@/lib/utils/audience";
import { typesForCategory } from "@/lib/constants/product-types";
import type { CategorySlug, Product, ProductType } from "@/types/store";
import { AudienceTabs } from "@/components/shop/AudienceTabs";
import { ProductTypeLinks } from "@/components/shop/ProductTypeLinks";
import { ProductCard } from "@/components/shop/ProductCard";
import { ShopFilterSort } from "@/components/shop/ShopFilterSort";
import { DashHero } from "@/components/ui/dashboard-cards";

/** Everything the shop shows comes from the URL, set by the top navigation bar. */
export interface ShopFilters {
  category: CategorySlug | "all";
  audience?: ShopAudience;
  productType?: ProductType;
  stateId?: string;
  query: string;
  size?: string;
  color?: string;
  inStockOnly: boolean;
  sort: CatalogSortOption;
}

export function ShopCatalogClient({ products, filters }: { products: Product[]; filters: ShopFilters }) {
  // Every category and side that matches the other filters, so each tab can show its own count.
  const matching = filterAndSortProducts(products, {
    query: filters.query,
    size: filters.size,
    color: filters.color,
    inStockOnly: filters.inStockOnly,
    sort: filters.sort,
    stateId: filters.stateId,
  });
  const { audience, productType } = filters;
  const onSide = filterAndSortProducts(matching, { category: filters.category, audience, sort: filters.sort });
  const filtered = filterAndSortProducts(onSide, { productType, sort: filters.sort });
  const ofType = productType ? filterAndSortProducts(matching, { productType }) : matching;
  const tabs = audienceTabs(ofType, filters.category, (target) => shopHref({ ...filters, ...target }));
  const types = typesForCategory(filters.category).map((t) => ({
    ...t,
    count: onSide.filter((p) => p.productType === t.slug).length,
  }));
  const typeHrefs = Object.fromEntries([
    ["all", shopHref({ ...filters, productType: undefined })],
    ...types.map((t) => [t.slug, shopHref({ ...filters, productType: t.slug })]),
  ]);

  const allVariants = products.flatMap((p) => p.variants);
  const sizes = getUniqueSizes(allVariants);
  const colors = getUniqueColors(allVariants);
  const category = CATEGORIES.find((c) => c.slug === filters.category);
  const chips = activeChips(filters);
  // Women, men or a type was chosen and nothing else is narrowing the list.
  const sideIsEmpty = Boolean(audience || productType) && chips.length === 0;

  const title = filters.query ? `Results for “${filters.query}”` : listingTitle(filters.category, audience, productType);
  // The category's own description lists other types, so it is left out once one is chosen.
  const subtitle = productType
    ? undefined
    : (category?.description ?? "from Boutiques across Nigeria.");

  return (
    <main className="bg-surface">
      <div className="mx-auto max-w-7xl px-4 pt-2 pb-10 sm:px-6 sm:pt-4 lg:px-10">
        <DashHero
          as="h1"
          eyebrow={`${filtered.length} ${filtered.length === 1 ? "item" : "items"}`}
          title={title}
          subtitle={subtitle}
        />

        {/* Sticks just below the navbar while scrolling. Filters and sort sit beside the tabs on phones. */}
        <div className="sticky top-[var(--header-h,8rem)] z-30 mt-4 flex flex-wrap items-center gap-2 bg-surface py-2">
          <AudienceTabs tabs={tabs} active={categoryAudience(filters.category) ?? audience} />
          <Suspense fallback={null}>
            <ShopFilterSort sizes={sizes} colors={colors} className="sm:hidden" />
          </Suspense>
        </div>
        {types.length > 0 && (
          <div className="mt-3">
            <ProductTypeLinks types={types} active={productType} hrefFor={typeHrefs} />
          </div>
        )}

        {chips.length > 0 && (
          <ul aria-label="Active filters" className="mt-4 flex flex-wrap items-center gap-2">
            {chips.map((chip) => (
              <li key={chip.key}>
                <Link
                  href={shopHref({ ...filters, ...chip.without })}
                  aria-label={`Remove filter: ${chip.label}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#CBE9DD] bg-[#EFFAF5] pr-3 pl-4 text-sm font-medium text-[#0B5A40] transition hover:border-[#0F7A56]"
                >
                  {chip.label}
                  <X className="h-3.5 w-3.5" aria-hidden />
                </Link>
              </li>
            ))}
            {chips.length > 1 && (
              <li>
                <Link
                  href={shopHref({ category: filters.category, audience, productType, query: "", inStockOnly: false, sort: filters.sort })}
                  className="px-2 text-sm font-semibold text-[#0B5A40] hover:underline"
                >
                  Clear all
                </Link>
              </li>
            )}
          </ul>
        )}

        {filtered.length === 0 ? (
          <div className="mt-6 rounded-3xl border border-[#CBE9DD] bg-[#EFFAF5] px-6 py-14 text-center">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-brand text-lime">
              <SearchX className="h-7 w-7" aria-hidden />
            </span>
            <h2 className="mt-5 font-sans text-xl font-bold text-[#111111]">
              {sideIsEmpty ? `No ${listingTitle(filters.category, audience, productType).toLowerCase()} yet` : "No items match"}
            </h2>
            <p className="mt-1.5 text-sm text-[#5D5952]">
              {sideIsEmpty ? "Check back soon, or see everything in this section." : "Remove a filter or choose another category."}
            </p>
            <Link
              href={sideIsEmpty ? shopHref({ ...filters, audience: undefined, productType: undefined }) : "/shop"}
              className="mt-6 inline-flex h-12 items-center rounded-full bg-brand px-7 text-sm font-semibold text-white transition hover:bg-brand-hover"
            >
              {sideIsEmpty ? `See all ${listingTitle(filters.category).toLowerCase()}` : "See all styles"}
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-2 gap-x-3 gap-y-8 sm:mt-8 sm:gap-x-6 sm:gap-y-10 md:grid-cols-3 lg:grid-cols-4">
            {filtered.map((product) => (
              <ProductCard key={product.id} product={product} showQuickSelect />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

/** The shop URL for a set of filters. Default values are left out. */
function shopHref(filters: ShopFilters): string {
  const params = new URLSearchParams();
  if (filters.category !== "all") params.set("category", filters.category);
  if (filters.audience) params.set("for", filters.audience);
  if (filters.productType) params.set("type", filters.productType);
  if (filters.stateId) params.set("state", filters.stateId);
  if (filters.query) params.set("q", filters.query);
  if (filters.size) params.set("size", filters.size);
  if (filters.color) params.set("color", filters.color);
  if (filters.inStockOnly) params.set("stock", "1");
  if (filters.sort !== "featured") params.set("sort", filters.sort);
  const query = params.toString();
  if (filters.category !== "all" && params.size === 1) return shopCategoryHref(filters.category);
  return query ? `/shop?${query}` : "/shop";
}

/** One removable chip per active filter. Category, women/men and type are left out: the page already shows them. */
function activeChips(filters: ShopFilters): Array<{ key: string; label: string; without: Partial<ShopFilters> }> {
  return [
    ...(filters.query ? [{ key: "q", label: `Search: ${filters.query}`, without: { query: "" } }] : []),
    ...(filters.stateId
      ? [{ key: "state", label: `Sold from ${stateName(filters.stateId)}`, without: { stateId: undefined } }]
      : []),
    ...(filters.size ? [{ key: "size", label: `Size ${filters.size}`, without: { size: undefined } }] : []),
    ...(filters.color ? [{ key: "color", label: filters.color, without: { color: undefined } }] : []),
    ...(filters.inStockOnly ? [{ key: "stock", label: "In stock", without: { inStockOnly: false } }] : []),
  ];
}
