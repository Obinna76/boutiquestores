"use client";

import Image from "next/image";
import type { ComponentType, ReactNode } from "react";
import { Check, Lock } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { formatNaira } from "@/lib/utils/currency";
import type { CartItem } from "@/types/store";

export interface CheckoutStepDef {
  title: string;
  description: string;
}

/** Green page header with the step progress. Steps the buyer has already reached can be clicked. */
export function CheckoutHeader({
  steps,
  current,
  maxReached,
  disabled,
  onSelect,
}: {
  steps: readonly CheckoutStepDef[];
  current: number;
  maxReached: number;
  disabled?: boolean;
  onSelect: (index: number) => void;
}) {
  return (
    <div className="relative overflow-hidden rounded-3xl bg-brand px-5 py-5 text-white sm:px-7 sm:py-6">
      <svg
        aria-hidden
        viewBox="0 0 300 300"
        className="pointer-events-none absolute -top-44 -right-32 h-80 w-80 motion-safe:animate-drift"
      >
        <circle cx="150" cy="150" r="140" fill="#145540" />
        <circle cx="150" cy="150" r="98" fill="#1B6B51" />
      </svg>
      <div className="relative">
        <div className="flex items-center justify-between gap-3">
          <h1 className="font-sans text-2xl font-extrabold tracking-tight sm:text-3xl">Checkout</h1>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-lime px-3 py-1.5 text-xs font-bold text-brand">
            <Lock className="h-3.5 w-3.5" aria-hidden />
            Secure
          </span>
        </div>

        <ol aria-label="Checkout steps" className="mt-5 flex max-w-2xl items-start">
          {steps.map((step, index) => {
            const active = index === current;
            const done = index < current;
            const clickable = !active && index <= maxReached && !disabled;
            const circle = active
              ? "bg-lime text-brand ring-4 ring-lime/25"
              : done
                ? "bg-white text-brand"
                : "border-2 border-white/50 text-white";
            return (
              <li key={step.title} aria-current={active ? "step" : undefined} className="relative flex-1">
                {index < steps.length - 1 && (
                  <span aria-hidden className="absolute top-[17px] right-[calc(-50%+26px)] left-[calc(50%+26px)] h-0.5 rounded-full bg-white/25">
                    <span
                      className={`block h-full origin-left rounded-full bg-lime motion-safe:transition-transform motion-safe:duration-500 ${
                        done ? "scale-x-100" : "scale-x-0"
                      }`}
                    />
                  </span>
                )}
                <button
                  type="button"
                  disabled={!clickable}
                  onClick={() => onSelect(index)}
                  className="group relative mx-auto flex flex-col items-center gap-2 rounded-xl px-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lime"
                >
                  <span className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold transition-colors ${circle}`}>
                    {done ? <Check className="h-4 w-4" aria-hidden /> : index + 1}
                  </span>
                  <span
                    className={`text-xs sm:text-sm ${active ? "font-bold text-white" : "font-medium text-white/80"} ${
                      clickable ? "group-hover:underline" : ""
                    }`}
                  >
                    {step.title}
                    {done && <span className="sr-only"> (done)</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

/** The bag's items and totals. Used in the desktop sidebar and the phone's collapsible summary. */
export function OrderSummary({
  items,
  subtotalKobo,
  deliveryLabel,
  deliveryFeeLabel,
  totalKobo,
  walletKobo = 0,
  feeMissing = false,
}: {
  items: CartItem[];
  subtotalKobo: number;
  deliveryLabel: string;
  deliveryFeeLabel: string;
  /** Before the wallet. */
  totalKobo: number;
  walletKobo?: number;
  /** The delivery fee has not loaded, so the total says it is still to be added. */
  feeMissing?: boolean;
}) {
  return (
    <div>
      <ul className="divide-y divide-[#ECE8E1]">
        {items.map((item) => (
          <li key={item.sku} className="flex items-center gap-3.5 py-3.5">
            <div className="relative h-16 w-14 shrink-0">
              <div className="relative h-full w-full overflow-hidden rounded-xl bg-[#EFEDE8]">
                <Image src={item.imageUrl} alt={item.name} fill sizes="56px" className="object-cover" />
              </div>
              {item.quantity > 1 && (
                <span
                  aria-hidden
                  className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#0F7A56] px-1.5 text-[11px] font-bold text-white ring-2 ring-white"
                >
                  {item.quantity}
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-sm font-semibold text-[#111111]">{item.name}</p>
              <p className="mt-0.5 text-xs text-[#6E6A63]">
                {item.color} · Size {item.size}
                {item.quantity > 1 ? ` · Qty ${item.quantity}` : ""}
              </p>
            </div>
            <span className="shrink-0 text-sm font-semibold text-[#111111]">
              {formatNaira(item.unitPriceKobo * item.quantity)}
            </span>
          </li>
        ))}
      </ul>

      <dl className="space-y-2.5 border-t border-[#ECE8E1] pt-4 text-sm">
        <div className="flex justify-between text-[#5D5952]">
          <dt>Subtotal</dt>
          <dd className="font-medium text-[#111111]">{formatNaira(subtotalKobo)}</dd>
        </div>
        <div className="flex justify-between gap-4 text-[#5D5952]">
          <dt className="min-w-0 truncate">{deliveryLabel}</dt>
          <dd className="shrink-0 font-medium text-[#111111]">{deliveryFeeLabel}</dd>
        </div>
        <AnimatePresence initial={false}>
          {walletKobo > 0 && (
            <motion.div
              key="wallet"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="flex justify-between overflow-hidden font-medium text-[#0B5A40]"
            >
              <dt>From your wallet</dt>
              <dd>−{formatNaira(walletKobo)}</dd>
            </motion.div>
          )}
        </AnimatePresence>
        <TotalRow label={walletKobo > 0 ? "Left to pay" : "Total"} totalKobo={totalKobo - walletKobo} feeMissing={feeMissing} />
      </dl>
    </div>
  );
}

/** The highlighted total. Must sit inside a <dl>. */
export function TotalRow({ label, totalKobo, feeMissing = false }: { label: string; totalKobo: number; feeMissing?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-[#EFFAF5] px-4 py-3.5 text-[#0B5A40]">
      <dt className="text-sm font-semibold">{label}</dt>
      <dd className="text-right text-xl font-extrabold tabular-nums">
        {formatNaira(totalKobo)}
        {feeMissing && <span className="block text-xs font-semibold">plus delivery</span>}
      </dd>
    </div>
  );
}

/** One row of the Review step, with an Edit button that returns to the step it came from. */
export function ReviewSection({
  title,
  icon: Icon,
  onEdit,
  children,
}: {
  title: string;
  icon: ComponentType<{ className?: string }>;
  onEdit?: () => void;
  children: ReactNode;
}) {
  return (
    <section className="flex items-start gap-3.5 py-4 first:pt-0 last:pb-0">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EFFAF5] text-[#0F7A56]">
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="font-sans text-sm font-bold text-[#111111]">{title}</h3>
        <div className="mt-1 space-y-0.5 text-sm break-words text-[#5D5952]">{children}</div>
      </div>
      {onEdit && (
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit ${title.toLowerCase()}`}
          className="-mt-2.5 -mr-3 inline-flex h-11 shrink-0 items-center rounded-full px-3 text-sm font-semibold text-[#0B5A40] underline-offset-4 transition hover:bg-[#EFFAF5] hover:underline focus-visible:outline-2 focus-visible:outline-[#0F7A56]"
        >
          Edit
        </button>
      )}
    </section>
  );
}
