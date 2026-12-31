"use client";

import { useState } from "react";
import { DEFAULT_OTHER_STATE_FEE_KOBO } from "@/lib/collection/fees";
import { splitDeliveryFee } from "@/lib/payouts/fees";

const naira = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 });

/** Type a delivery fee, see what each rider receives. Uses the same split as the real payouts. */
export function RiderEarningsCalculator() {
  const [fee, setFee] = useState(String(DEFAULT_OTHER_STATE_FEE_KOBO / 100));
  const [riders, setRiders] = useState(1);
  const feeKobo = Math.round(Math.max(0, Number(fee) || 0) * 100);
  const shares = splitDeliveryFee(feeKobo, riders);

  return (
    <div className="rounded-3xl border border-[#ECE8E1] bg-white p-6 sm:p-8">
      <label className="block text-sm font-semibold text-[#111111]">
        Delivery fee on the order (₦)
        <input
          type="number"
          inputMode="numeric"
          min={0}
          value={fee}
          onChange={(e) => setFee(e.target.value)}
          className="mt-2 h-12 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-4 text-base focus:border-[#111111] focus:bg-white focus:outline-none"
        />
      </label>
      <div role="group" aria-label="Riders on the order" className="mt-4 grid grid-cols-2 gap-2">
        {[1, 2].map((count) => (
          <button
            key={count}
            type="button"
            onClick={() => setRiders(count)}
            aria-pressed={riders === count}
            className={`h-11 rounded-full border text-sm font-semibold transition ${
              riders === count ? "border-[#0B3D2E] bg-[#0B3D2E] text-white" : "border-[#DED9D0] text-[#4D4942] hover:border-[#111111]"
            }`}
          >
            {count === 1 ? "One rider" : "Two riders"}
          </button>
        ))}
      </div>
      <dl className="mt-6 space-y-3 text-sm" aria-live="polite">
        <div className="flex justify-between">
          <dt className="text-[#4D4942]">Delivery fee</dt>
          <dd className="font-semibold">{naira.format(feeKobo / 100)}</dd>
        </div>
        {shares.map((share, index) => (
          <div key={index} className={`flex justify-between text-base ${index === 0 ? "border-t border-[#ECE8E1] pt-3" : ""}`}>
            <dt className="font-bold">{riders === 1 ? "You receive" : index === 0 ? "First rider to accept" : "Second rider"}</dt>
            <dd className="font-extrabold text-[#0B3D2E]">{naira.format(share / 100)}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-xs text-[#6E6A63]">
        An example. The fee depends on where the order is going. We cover the bank transfer charge, so your full share reaches you.
      </p>
    </div>
  );
}
