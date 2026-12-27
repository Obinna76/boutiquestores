import Link from "next/link";
import { CATEGORIES } from "@/lib/constants/store";
import { stateName } from "@/lib/constants/nigeria-states";
import { filterAndSortProducts, type CatalogSortOption } from "@/lib/utils/catalog";
import type { CategorySlug, Product } from "@/types/store";
import { ProductCard } from "@/components/shop/ProductCard";
import { ShopPromoCard } from "@/components/shop/ShopPromoCard";

/** Everything the shop shows comes from the URL, set by the top navigation bar. */
export interface ShopFilters {
  category: CategorySlug | "all";
  stateId?: string;
  query: string;
  size?: string;
  color?: string;
  inStockOnly: boolean;
  sort: CatalogSortOption;
}

export function ShopCatalogClient({ products, filters }: { products: Product[]; filters: ShopFilters }) {
  const filtered = filterAndSortProducts(products, {
    category: filters.category,
    query: filters.query,
    size: filters.size,
    color: filters.color,
    inStockOnly: filters.inStockOnly,
    sort: filters.sort,
    stateId: filters.stateId,
  });

  const category = CATEGORIES.find((c) => c.slug === filters.category);
  const hasActiveFilters =
    filters.category !== "all" ||
    Boolean(filters.stateId) ||
    Boolean(filters.query) ||
    Boolean(filters.size) ||
    Boolean(filters.color) ||
    filters.inStockOnly ||
    filters.sort !== "featured";

  return (
    <main className="bg-surface">
      <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 sm:pt-8 lg:px-10">
        <ShopPromoCard className="mt-0" />

        <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-sans text-2xl font-extrabold tracking-tight text-[#111111] uppercase sm:text-3xl">
              {category ? category.name : "All styles"}
            </h1>
            {filters.stateId && (
              <p className="mt-1 text-xs text-[#6E6A63]">Showing products sold from {stateName(filters.stateId)}.</p>
            )}
          </div>
          <p className="text-xs font-medium text-[#6E6A63]">
            <span className="font-semibold text-[#111111]">{filtered.length}</span> {filtered.length === 1 ? "item" : "items"}
          </p>
        </div>

        {filtered.length === 0 ? (
          <div className="my-12 rounded-2xl border border-[#ECE8E1] bg-[#F7F5F2] px-6 py-16 text-center">
            <p className="font-sans text-lg font-bold text-[#111111]">No matching pieces found</p>
            <p className="mt-1.5 text-xs text-[#6E6A63] sm:text-sm">Try clearing your filters or choosing another category.</p>
            {hasActiveFilters && (
              <Link
                href="/shop"
                className="mt-6 inline-flex items-center rounded-[4px] bg-[#111111] px-6 py-2.5 text-xs font-semibold text-white transition hover:bg-[#2A2A2A]"
              >
                Reset all filters
              </Link>
            )}
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-8 pb-8 sm:gap-x-6 sm:gap-y-10 sm:pb-10 lg:grid-cols-4">
            {filtered.map((product) => (
              <ProductCard key={product.id} product={product} showQuickSelect />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
