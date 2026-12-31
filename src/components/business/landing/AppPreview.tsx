"use client";

import { useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { PhoneFrame } from "@/components/business/landing/phone";

export interface PreviewTab {
  key: string;
  label: string;
  icon: LucideIcon;
  screen: ReactNode;
}

/** A tappable picture of a business app. Sample data only, marked as an example. */
export function AppPreview({ title, label, tabs }: { title: string; label: string; tabs: PreviewTab[] }) {
  const [active, setActive] = useState(tabs[0].key);
  const current = tabs.find((t) => t.key === active) ?? tabs[0];

  return (
    <PhoneFrame label={label} interactive>
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between bg-[#0B3D2E] px-4 py-3 text-white">
          <span className="font-sans text-xs font-extrabold">{title}</span>
          <span className="rounded-full bg-lime px-2 py-0.5 text-[9px] font-bold text-[#0B3D2E]">EXAMPLE</span>
        </div>

        <div className="flex-1 space-y-3 overflow-hidden p-3">{current.screen}</div>

        <div className="grid border-t border-[#E6E1D8] bg-white" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
          {tabs.map(({ key, label: tabLabel, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setActive(key)}
              aria-pressed={current.key === key}
              className={`flex flex-col items-center gap-0.5 py-2 text-[9px] font-semibold ${current.key === key ? "text-[#0B3D2E]" : "text-[#6E6A63]"}`}
            >
              <Icon className="h-4 w-4" aria-hidden />
              {tabLabel}
            </button>
          ))}
        </div>
      </div>
    </PhoneFrame>
  );
}
