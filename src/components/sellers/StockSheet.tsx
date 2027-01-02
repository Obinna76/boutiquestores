"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Minus, Plus, X } from "lucide-react";
import { primaryButton } from "@/components/partner/workspace";
import { setSellerVariantStockRequest } from "@/lib/sellers/client";
import { runWithFeedback } from "@/lib/store/feedback-store";
import { formatNaira } from "@/lib/utils/currency";
import type { Product } from "@/types/store";

const STEP = "flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#DED9D0] bg-white transition active:scale-95 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-brand";

/** Slides up from the bottom so a seller can correct the count of each size and colour. */
export function StockSheet({ product, onSaved, onClose }: { product: Product; onSaved: (product: Product) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  // Only the counts the seller touched, so a sale that arrives meanwhile is not written over.
  const [edits, setEdits] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  const changed = product.variants.filter((v) => edits[v.sku] !== undefined && edits[v.sku] !== v.stock);

  function set(sku: string, value: number) {
    setEdits((prev) => ({ ...prev, [sku]: Math.min(100000, Math.max(0, Math.trunc(value) || 0)) }));
  }

  async function save() {
    setBusy(true);
    const worked = await runWithFeedback({ processing: "Saving…", success: "Saved", message: "Your stock is up to date." }, async () => {
      // One at a time: each save returns the whole product with that count in it.
      for (const variant of changed) {
        onSaved(await setSellerVariantStockRequest(product.id, variant.sku, edits[variant.sku]));
      }
    });
    setBusy(false);
    if (worked) onClose();
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="stock-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(event) => {
        if (event.target === dialog.current && !busy) onClose();
      }}
      className="m-0 mt-auto max-h-[85dvh] w-full max-w-none rounded-t-3xl bg-white p-0 text-[#111111] backdrop:bg-black/50 sm:mx-auto sm:mb-auto sm:max-w-md sm:rounded-3xl"
    >
      <div className="flex max-h-[85dvh] flex-col">
        <div className="flex items-start gap-3 border-b border-[#F0EDE7] px-5 py-4">
          <div className="min-w-0 flex-1">
            <h2 id="stock-title" className="truncate font-sans text-base font-extrabold">
              {product.name}
            </h2>
            <p className="text-sm text-[#6E6A63]">{formatNaira(product.priceKobo)} · Change how many you have</p>
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Close" className="-m-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-[#F1EEE8]">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <ul className="min-h-0 flex-1 divide-y divide-[#F0EDE7] overflow-y-auto px-5">
          {product.variants.map((v) => {
            const count = edits[v.sku] ?? v.stock;
            const name = [v.size, v.color].filter(Boolean).join(" · ");
            return (
              <li key={v.sku} className="flex items-center gap-3 py-3">
                <span aria-hidden className="h-6 w-6 shrink-0 rounded-full border border-black/10" style={{ backgroundColor: v.colorHex }} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{name}</span>
                  {count === 0 && <span className="block text-xs font-semibold text-rose-700">Sold out</span>}
                </span>
                <button type="button" onClick={() => set(v.sku, count - 1)} disabled={busy || count === 0} aria-label={`One less of ${name}`} className={STEP}>
                  <Minus className="h-4 w-4" aria-hidden />
                </button>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={count}
                  onChange={(e) => set(v.sku, Number(e.target.value))}
                  onFocus={(e) => e.target.select()}
                  disabled={busy}
                  aria-label={`How many of ${name}`}
                  className="h-11 w-14 shrink-0 rounded-xl bg-[#F7F5F2] text-center text-base font-bold tabular-nums [appearance:textfield] focus-visible:outline-2 focus-visible:outline-brand [&::-webkit-inner-spin-button]:appearance-none"
                />
                <button type="button" onClick={() => set(v.sku, count + 1)} disabled={busy} aria-label={`One more of ${name}`} className={STEP}>
                  <Plus className="h-4 w-4" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>

        <div className="border-t border-[#F0EDE7] px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
          <button type="button" onClick={() => void save()} disabled={busy || changed.length === 0} className={`${primaryButton} w-full`}>
            {busy ? "Saving…" : "Save stock"}
          </button>
          <Link href="/sell/dashboard?tab=products" className="mt-1 flex h-11 items-center justify-center text-sm font-semibold text-[#0F6A4B]">
            Change photos or price in Products
          </Link>
        </div>
      </div>
    </dialog>
  );
}
