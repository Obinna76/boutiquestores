import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getPublishedProducts } from "@/lib/data/products";
import { ProductCard } from "@/components/shop/ProductCard";
import { CATEGORIES } from "@/lib/constants/store";
import type { Product } from "@/types/store";

const PER_CATEGORY_LIMIT = 6;

export async function NewArrivalsSection() {
  const products = await getPublishedProducts();
  const arrivals = products.filter((p) => p.isNewArrival);

  // One group per category, in the order defined in CATEGORIES.
  const groups = CATEGORIES.map((category) => ({
    category,
    items: arrivals
      .filter((p) => p.category === category.slug)
      .slice(0, PER_CATEGORY_LIMIT) as Product[],
  })).filter((group) => group.items.length > 0);

  return (
    <section id="new-arrivals" className="bg-surface py-8 sm:py-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <h2 className="font-sans text-2xl font-extrabold tracking-tight text-[#111111] sm:text-3xl">
          New arrivals
        </h2>
        <p className="mt-1 text-sm text-[#5D5952] sm:text-base">Fresh styles, just in.</p>

        <div className="mt-6 space-y-10 sm:mt-8 sm:space-y-12">
          {groups.map(({ category, items }) => (
            <div key={category.slug}>
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-sans text-lg font-bold text-[#111111] sm:text-xl">{category.name}</h3>
                <Link
                  href={`/shop?category=${category.slug}`}
                  aria-label={`See all ${category.name}`}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[#EFFAF5] px-4 text-xs font-semibold text-[#0B5A40] transition hover:bg-[#D9F2E7] sm:text-sm"
                >
                  See all
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </Link>
              </div>

              {/*
                Scrolling row. Always on mobile and tablet. On desktop only when
                there are more than 4 items: 4 cards show in full and the 5th peeks in.
              */}
              <div
                className={`-mx-4 mt-4 snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 scroll-px-4 sm:scroll-px-6 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:gap-6 [&::-webkit-scrollbar]:hidden ${
                  items.length > 4 ? "flex" : "flex lg:hidden"
                }`}
              >
                {items.map((product) => (
                  <div
                    key={product.id}
                    className={`shrink-0 snap-start w-[72%] sm:w-[45%] ${
                      items.length > 4 ? "lg:w-[calc((100%-6rem)/4.5)]" : ""
                    }`}
                  >
                    <ProductCard product={product} />
                  </div>
                ))}
              </div>

              {/* Desktop grid, used when there are 4 or fewer items. */}
              {items.length <= 4 && (
                <div className="mt-4 hidden grid-cols-4 gap-x-6 gap-y-10 lg:grid">
                  {items.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
