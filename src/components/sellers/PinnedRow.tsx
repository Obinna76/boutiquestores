"use client";

import type { ReactNode } from "react";
import { ProductCard } from "@/components/shop/ProductCard";
import type { Product } from "@/types/store";

/**
 * Pinned products in a row that scrolls sideways: three and a half on phones, so the next one peeks in,
 * and four and a half on wider screens. The same row buyers see and the seller previews.
 */
export function PinnedRow({ products, action }: { products: Product[]; action?: (product: Product) => ReactNode }) {
  return (
    <ul className="-mx-3 flex snap-x snap-mandatory scroll-px-3 gap-2 overflow-x-auto overscroll-x-contain px-3 pb-1 [scrollbar-width:none] sm:-mx-4 sm:scroll-px-4 sm:gap-3 sm:px-4 [&::-webkit-scrollbar]:hidden">
      {products.map((product) => (
        <li key={product.id} className="flex w-[calc((100%-1.5rem)/3.5)] shrink-0 snap-start flex-col rounded-2xl bg-white p-1 pb-2 sm:w-[calc((100%-3rem)/4.5)] sm:p-2 sm:pb-3">
          {/* In the seller's preview the card is a picture of what buyers get, so it does not react to taps. */}
          <div inert={!!action}>
            <ProductCard product={product} compact />
          </div>
          {action && <div className="mt-auto pt-2">{action(product)}</div>}
        </li>
      ))}
    </ul>
  );
}
