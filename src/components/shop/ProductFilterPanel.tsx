"use client";

import { useState } from "react";

export interface ColorOption {
  color: string;
  colorHex: string;
}

/** Empty text means that filter is off. */
export interface ProductFilterValue {
  size: string;
  color: string;
  inStockOnly: boolean;
}

const NO_FILTERS: ProductFilterValue = { size: "", color: "", inStockOnly: false };

/** Size, colour and in-stock choices. Nothing changes until Apply is tapped. Mount it when it opens, so it starts from `value`. */
export function ProductFilterPanel({
  sizes,
  colors,
  value,
  onApply,
}: {
  sizes: string[];
  colors: ColorOption[];
  value: ProductFilterValue;
  onApply: (value: ProductFilterValue) => void;
}) {
  const [draft, setDraft] = useState(value);
  const patch = (changes: Partial<ProductFilterValue>) => setDraft((prev) => ({ ...prev, ...changes }));

  return (
    <>
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-5 sm:grid-cols-3 sm:px-6 lg:px-10">
        <div>
          <p className="text-sm font-bold text-[#111111]">Size</p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {sizes.map((size) => {
              const selected = draft.size === size;
              return (
                <button
                  key={size}
                  type="button"
                  onClick={() => patch({ size: selected ? "" : size })}
                  aria-pressed={selected}
                  className={`min-w-11 rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
                    selected
                      ? "border-brand bg-brand text-white"
                      : "border-[#DED9D0] text-[#111111] hover:border-[#0F7A56] hover:bg-[#EFFAF5]"
                  }`}
                >
                  {size}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-sm font-bold text-[#111111]">Colour</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {colors.map((c) => {
              const selected = draft.color === c.color;
              return (
                <button
                  key={c.color}
                  type="button"
                  onClick={() => patch({ color: selected ? "" : c.color })}
                  aria-pressed={selected}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition ${
                    selected
                      ? "border-brand bg-brand text-white"
                      : "border-[#DED9D0] text-[#111111] hover:border-[#0F7A56] hover:bg-[#EFFAF5]"
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-black/20"
                    style={{ backgroundColor: c.colorHex }}
                  />
                  {c.color}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div>
            <p className="text-sm font-bold text-[#111111]">Availability</p>
            <label className="mt-3 flex cursor-pointer items-center gap-2.5 text-sm font-medium text-[#111111]">
              <input
                type="checkbox"
                checked={draft.inStockOnly}
                onChange={(e) => patch({ inStockOnly: e.target.checked })}
                className="h-4 w-4 rounded border-[#DED9D0] accent-[#0F7A56]"
              />
              Show in-stock items only
            </label>
          </div>
        </div>
      </div>
      {/* Stays in view while a long list of colours scrolls behind it */}
      <div className="sticky bottom-0 border-t border-[#ECE8E1] bg-surface">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6 lg:px-10">
          <button
            type="button"
            onClick={() => onApply(draft)}
            className="h-11 flex-1 rounded-full bg-brand px-7 text-sm font-semibold text-white transition hover:bg-brand-hover sm:flex-none"
          >
            Apply filters
          </button>
          <button
            type="button"
            onClick={() => onApply(NO_FILTERS)}
            className="h-11 rounded-full px-5 text-sm font-semibold text-[#0B5A40] transition hover:bg-[#EFFAF5]"
          >
            Clear
          </button>
        </div>
      </div>
    </>
  );
}
