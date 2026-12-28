"use client";

import Link from "next/link";
import type { AudienceTab, AudienceTarget, ShopAudience } from "@/lib/utils/audience";

/**
 * A segmented control to narrow a list to women's or men's products.
 * Pass `onSelect` to filter in place; without it each tab is a normal link.
 */
export function AudienceTabs({
  tabs,
  active,
  onSelect,
}: {
  tabs: AudienceTab[];
  active: ShopAudience | undefined;
  onSelect?: (target: AudienceTarget) => void;
}) {
  return (
    <nav aria-label="Shop for women or men" className="inline-flex max-w-full gap-1 overflow-x-auto rounded-full border border-[#CBE9DD] bg-[#EFFAF5] p-1">
      {tabs.map((tab) => {
        const selected = tab.value === (active ?? "all");
        return (
          <Link
            key={tab.value}
            href={tab.href}
            scroll={false}
            aria-current={selected ? "true" : undefined}
            onClick={(event) => {
              if (!onSelect || event.metaKey || event.ctrlKey || event.shiftKey) return;
              event.preventDefault();
              onSelect(tab);
            }}
            className={`inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition sm:px-5 ${
              selected ? "bg-brand text-white" : "text-[#0B5A40] hover:bg-white"
            }`}
          >
            {tab.label}
            <span className={`text-xs font-bold tabular-nums ${selected ? "text-lime" : "text-[#5D5952]"}`}>{tab.count}</span>
          </Link>
        );
      })}
    </nav>
  );
}
