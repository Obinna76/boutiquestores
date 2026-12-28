import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getPublishedProducts } from "@/lib/data/products";
import { ProductCard } from "@/components/shop/ProductCard";
import { CATEGORY_TONES } from "@/lib/constants/category-tones";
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

        <div className="mt-5 space-y-5 sm:mt-6 sm:space-y-8">
          {groups.map(({ category, items }) => {
            const tone = CATEGORY_TONES[category.slug];
            return (
              <section
                key={category.slug}
                aria-labelledby={`arrivals-${category.slug}`}
                className={`overflow-hidden rounded-3xl p-4 sm:p-6 ${tone.card} ${tone.text}`}
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <h3 id={`arrivals-${category.slug}`} className="font-sans text-xl font-extrabold sm:text-2xl">
                      {category.name}
                    </h3>
                    <p className="mt-0.5 text-sm">{category.description}</p>
                  </div>
                  <Link
                    href={`/shop?category=${category.slug}`}
                    aria-label={`See all ${category.name}`}
                    className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition ${tone.button}`}
                  >
                    See all
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                </div>

                {/*
                  Scrolling row that runs to the card's edges. Always on mobile and tablet. On desktop only when
                  there are more than 4 items: 4 products show in full and the 5th peeks in.
                */}
                <div
                  className={`-mx-4 mt-4 snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 [scrollbar-width:none] sm:-mx-6 sm:scroll-px-6 sm:gap-4 sm:px-6 [&::-webkit-scrollbar]:hidden ${
                    items.length > 4 ? "flex" : "flex lg:hidden"
                  }`}
                >
                  {items.map((product) => (
                    <div
                      key={product.id}
                      className={`w-[72%] shrink-0 snap-start rounded-2xl bg-white p-2 pb-3 sm:w-[45%] ${
                        items.length > 4 ? "lg:w-[calc((100%-6rem)/4.5)]" : ""
                      }`}
                    >
                      <ProductCard product={product} />
                    </div>
                  ))}
                </div>

                {/* Desktop grid, used when there are 4 or fewer items. */}
                {items.length <= 4 && (
                  <div className="mt-4 hidden grid-cols-4 gap-4 lg:grid">
                    {items.map((product) => (
                      <div key={product.id} className="rounded-2xl bg-white p-2 pb-3">
                        <ProductCard product={product} />
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </section>
  );
}
