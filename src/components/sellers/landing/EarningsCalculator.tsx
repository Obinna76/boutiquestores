"use client";

import { useState } from "react";
import { SELLER_COMMISSION_PERCENT } from "@/lib/sellers/commission";

const naira = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 });

/** Type an item price, see what the store keeps and what the seller receives. */
export function EarningsCalculator() {
  const [price, setPrice] = useState("10000");
  const value = Math.max(0, Number(price) || 0);
  const commission = Math.round((value * SELLER_COMMISSION_PERCENT) / 100);
  const keep = value - commission;

  return (
    <div className="rounded-3xl border border-[#ECE8E1] bg-white p-6 sm:p-8">
      <label className="block text-sm font-semibold text-[#111111]">
        Price of one item (₦)
        <input
          type="number"
          inputMode="numeric"
          min={0}
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          className="mt-2 h-12 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-4 text-base focus:border-[#111111] focus:bg-white focus:outline-none"
        />
      </label>
      <dl className="mt-6 space-y-3 text-sm">
        <div className="flex justify-between">
          <dt className="text-[#4D4942]">Item price</dt>
          <dd className="font-semibold">{naira.format(value)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-[#4D4942]">Store commission ({SELLER_COMMISSION_PERCENT}%)</dt>
          <dd className="font-semibold text-red-700">− {naira.format(commission)}</dd>
        </div>
        <div className="flex justify-between border-t border-[#ECE8E1] pt-3 text-base">
          <dt className="font-bold">You receive</dt>
          <dd className="font-extrabold text-[#0B3D2E]">{naira.format(keep)}</dd>
        </div>
      </dl>
      <p className="mt-4 text-xs text-[#6E6A63]">Delivery fees are paid by the buyer and are not part of the commission.</p>
    </div>
  );
}
