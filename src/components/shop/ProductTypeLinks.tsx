"use client";

import Link from "next/link";
import type { ProductTypeInfo } from "@/lib/constants/product-types";
import type { ProductType } from "@/types/store";

/** A row of product types inside a category, such as Watches and Sunglasses. Scrolls sideways on phones. */
export function ProductTypeLinks({
  types,
  active,
  hrefFor,
  onSelect,
}: {
  types: Array<ProductTypeInfo & { count: number }>;
  active: ProductType | undefined;
  hrefFor: Record<string, string>;
  /** Filters in place. Without it each choice is a normal link. */
  onSelect?: (type: ProductType | undefined) => void;
}) {
  if (types.length === 0) return null;
  const options = [{ slug: undefined, name: "All types", count: undefined }, ...types];

  return (
    <nav
      aria-label="Product type"
      className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden"
    >
      {options.map((option) => {
        const selected = option.slug === active;
        return (
          <Link
            key={option.slug ?? "all"}
            href={hrefFor[option.slug ?? "all"]}
            scroll={false}
            aria-current={selected ? "true" : undefined}
            onClick={(event) => {
              if (!onSelect || event.metaKey || event.ctrlKey || event.shiftKey) return;
              event.preventDefault();
              onSelect(option.slug);
            }}
            className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold whitespace-nowrap transition ${
              selected
                ? "border-brand bg-brand text-white"
                : "border-[#DED9D0] bg-white text-[#111111] hover:border-[#0F7A56] hover:bg-[#EFFAF5]"
            }`}
          >
            {option.name}
            {option.count !== undefined && (
              <span className={`text-xs font-bold tabular-nums ${selected ? "text-lime" : "text-[#5D5952]"}`}>{option.count}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
