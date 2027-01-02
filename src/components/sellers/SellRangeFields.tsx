"use client";

import { ITEM_GROUPS, type ItemGroup } from "@/lib/constants/product-items";
import { AUDIENCE_LABEL, AUDIENCE_OPTIONS } from "@/lib/utils/audience";
import type { ProductAudience } from "@/types/store";

export interface SellRange {
  sells: ItemGroup[];
  sellsFor: ProductAudience[];
}

function TickBoxes<T extends string>({
  title,
  options,
  ticked,
  onChange,
}: {
  title: string;
  options: { id: T; label: string }[];
  ticked: T[];
  onChange: (ticked: T[]) => void;
}) {
  return (
    <fieldset>
      <legend className="text-xs font-semibold text-[#111111]">{title}</legend>
      <div className="mt-1.5 grid grid-cols-2 gap-2">
        {options.map((option) => {
          const on = ticked.includes(option.id);
          return (
            <label
              key={option.id}
              className={`flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border px-2.5 text-[13px] sm:min-h-11 sm:gap-2.5 sm:rounded-xl sm:px-3 sm:text-sm font-semibold text-[#111111] ${
                on ? "border-brand bg-[#EFFAF5]" : "border-[#DED9D0] bg-white"
              }`}
            >
              <input
                type="checkbox"
                checked={on}
                onChange={() => onChange(on ? ticked.filter((t) => t !== option.id) : [...ticked, option.id])}
                className="h-4 w-4 shrink-0 accent-brand"
              />
              {option.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** What a shop sells and who for. Asked at registration and changed on the profile. */
export function SellRangeFields({ value, onChange }: { value: SellRange; onChange: (value: SellRange) => void }) {
  return (
    <div className="space-y-4">
      <TickBoxes title="What do you sell? Tick all that apply." options={ITEM_GROUPS} ticked={value.sells} onChange={(sells) => onChange({ ...value, sells })} />
      <TickBoxes
        title="Who are your products for? Tick all that apply."
        options={AUDIENCE_OPTIONS.map((id) => ({ id, label: AUDIENCE_LABEL[id] }))}
        ticked={value.sellsFor}
        onChange={(sellsFor) => onChange({ ...value, sellsFor })}
      />
    </div>
  );
}
