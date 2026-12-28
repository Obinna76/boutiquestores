"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, Truck, X } from "lucide-react";
import { DashMotion } from "@/components/ui/motion";
import { STORE_CLOSED_MESSAGE } from "@/lib/constants/store-status";
import { useStoreStatus } from "@/lib/store/store-status";
import { selectCartSubtotalKobo, useCartStore } from "@/lib/store/cart-store";
import { formatNaira } from "@/lib/utils/currency";
import { stateName } from "@/lib/constants/nigeria-states";
import { useAccountStore } from "@/lib/store/account-store";
import { previewDeliveryFeeKobo, useDeliveryTable } from "@/lib/collection/client";

/** The bag, sliding in from the right. It stays mounted until the closing slide has finished. */
export function CartDrawer() {
  const isDrawerOpen = useCartStore((state) => state.isDrawerOpen);

  return (
    <DashMotion>
      <AnimatePresence>{isDrawerOpen && <CartPanel key="cart" />}</AnimatePresence>
    </DashMotion>
  );
}

function CartPanel() {
  const isStoreOpen = useStoreStatus((s) => s.isOpen);
  const closeDrawer = useCartStore((state) => state.closeDrawer);
  const items = useCartStore((state) => state.items);
  const updateQuantity = useCartStore((state) => state.updateQuantity);
  const removeItem = useCartStore((state) => state.removeItem);
  const subtotalKobo = useCartStore(selectCartSubtotalKobo);
  const savedStateId = useAccountStore((s) => s.profile?.state ?? "");
  const deliveryTable = useDeliveryTable();
  const deliveryFeeKobo = previewDeliveryFeeKobo(
    deliveryTable,
    savedStateId,
    items.map((item) => item.originState),
  );
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const closeRef = useRef<HTMLButtonElement>(null);

  // Move focus into the panel, close it on Escape, and give focus back to where it was.
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") closeDrawer();
    }
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("keydown", handleKey);
      previous?.focus({ preventScroll: true });
    };
  }, [closeDrawer]);

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping bag">
      <motion.div
        className="fixed inset-0 bg-black/50"
        onClick={closeDrawer}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      />

      <motion.aside
        className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
      >
        <div className="flex items-center justify-between bg-brand px-5 py-4 text-white sm:px-6">
          <h2 className="flex items-center gap-2.5 font-sans text-lg font-bold">
            <ShoppingBag className="h-5 w-5" aria-hidden />
            Your bag
            {itemCount > 0 && (
              <span className="rounded-full bg-lime px-2.5 py-0.5 text-xs font-bold text-brand">
                {itemCount} {itemCount === 1 ? "item" : "items"}
              </span>
            )}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={closeDrawer}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-white transition hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-lime"
            aria-label="Close bag"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-brand text-lime">
                <ShoppingBag className="h-7 w-7" aria-hidden />
              </span>
              <p className="mt-5 font-sans text-xl font-bold text-[#111111]">Your bag is empty</p>
              <p className="mt-1.5 max-w-xs text-sm text-[#5D5952]">Add clothes, shoes, bags or accessories you like.</p>
              <Link
                href="/shop"
                onClick={closeDrawer}
                className="mt-6 inline-flex h-12 items-center gap-2 rounded-full bg-brand px-7 text-sm font-semibold text-white transition hover:bg-brand-hover"
              >
                Start shopping
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          ) : (
            <ul className="space-y-3">
              {items.map((item) => (
                <li key={item.sku} className="flex gap-3.5 rounded-2xl border border-[#ECE8E1] p-3">
                  <div className="relative h-28 w-22 shrink-0 overflow-hidden rounded-xl bg-[#EFEDE8]">
                    <Image src={item.imageUrl} alt={item.name} fill sizes="88px" className="object-cover" />
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-1">
                      <div className="min-w-0">
                        <Link
                          href={`/shop/product/${item.slug}`}
                          onClick={closeDrawer}
                          className="line-clamp-2 text-sm font-semibold text-[#111111] transition hover:text-[#0F7A56]"
                        >
                          {item.name}
                        </Link>
                        <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-[#5D5952]">
                          <span
                            aria-hidden
                            className="inline-block h-3 w-3 rounded-full border border-black/15"
                            style={{ backgroundColor: item.colorHex }}
                          />
                          {item.color} · Size {item.size}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.sku)}
                        className="-mt-1.5 -mr-1.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#6E6A63] transition hover:bg-rose-50 hover:text-rose-700"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2">
                      <div className="inline-flex items-center rounded-full border border-[#DED9D0]">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.sku, item.quantity - 1)}
                          className="flex h-9 w-9 items-center justify-center rounded-full text-[#111111] transition hover:bg-[#EFFAF5]"
                          aria-label={`Decrease quantity of ${item.name}`}
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span aria-live="polite" className="min-w-6 text-center text-sm font-bold text-[#111111]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.sku, item.quantity + 1)}
                          disabled={item.quantity >= item.maxStock}
                          className="flex h-9 w-9 items-center justify-center rounded-full text-[#111111] transition hover:bg-[#EFFAF5] disabled:opacity-40"
                          aria-label={`Increase quantity of ${item.name}`}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <span className="text-sm font-bold text-[#0B5A40]">
                        {formatNaira(item.unitPriceKobo * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-[#ECE8E1] px-5 py-4 sm:px-6 sm:py-5">
            <p className="flex items-center gap-2.5 text-sm text-[#184F90]">
              <Truck className="h-4 w-4 shrink-0" aria-hidden />
              {savedStateId && deliveryFeeKobo != null
                ? `Delivery to ${stateName(savedStateId)}: ${formatNaira(deliveryFeeKobo)}, added at checkout`
                : "The delivery fee is added at checkout"}
            </p>
            <div className="mt-3 flex items-center justify-between rounded-xl bg-[#EFFAF5] px-4 py-3 text-[#0B5A40]">
              <span className="text-sm font-semibold">Subtotal</span>
              <span className="text-xl font-extrabold">{formatNaira(subtotalKobo)}</span>
            </div>
            {isStoreOpen ? (
              <Link
                href="/checkout"
                onClick={closeDrawer}
                className="mt-3 flex h-13 w-full items-center justify-center gap-2 rounded-full bg-brand text-sm font-semibold text-white transition hover:bg-brand-hover"
              >
                Go to checkout
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            ) : (
              <p className="mt-3 rounded-xl border border-[#F2D58A] bg-[#FFF9EA] px-4 py-3 text-sm text-[#6B4300]">
                {STORE_CLOSED_MESSAGE}
              </p>
            )}
            <button
              type="button"
              onClick={closeDrawer}
              className="mt-1 h-11 w-full rounded-full text-sm font-semibold text-[#0B5A40] transition hover:bg-[#EFFAF5]"
            >
              Continue shopping
            </button>
          </div>
        )}
      </motion.aside>
    </div>
  );
}
