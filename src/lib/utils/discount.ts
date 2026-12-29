import type { Product } from "@/types/store";

export const DISCOUNT_TAG_COLORS = [
  { id: "lime", name: "Lime", bg: "#D4F53C", text: "#0B3D2E" },
  { id: "deep-green", name: "Deep green", bg: "#0B3D2E", text: "#FFFFFF" },
  { id: "emerald", name: "Emerald", bg: "#0F7A56", text: "#FFFFFF" },
  { id: "black", name: "Black", bg: "#111111", text: "#FFFFFF" },
  { id: "red", name: "Red", bg: "#DC2626", text: "#FFFFFF" },
  { id: "burnt-orange", name: "Burnt orange", bg: "#C2410C", text: "#FFFFFF" },
  { id: "gold", name: "Gold", bg: "#F5B700", text: "#111111" },
  { id: "royal-blue", name: "Royal blue", bg: "#1D4ED8", text: "#FFFFFF" },
  { id: "purple", name: "Purple", bg: "#6D28D9", text: "#FFFFFF" },
  { id: "pink", name: "Pink", bg: "#BE185D", text: "#FFFFFF" },
] as const;

export type DiscountTagColorId = (typeof DISCOUNT_TAG_COLORS)[number]["id"];

export const DEFAULT_TAG_COLOR: DiscountTagColorId = "lime";

export function tagColorOf(id: string | undefined) {
  return DISCOUNT_TAG_COLORS.find((c) => c.id === id) ?? DISCOUNT_TAG_COLORS[0];
}

/** Sale price in kobo, rounded to whole naira. */
export function discountedKobo(originalKobo: number, percent: number): number {
  return Math.round((originalKobo * (100 - percent)) / 100 / 100) * 100;
}

/**
 * Display info for a discounted product, or null when there is no discount.
 * `activePriceKobo` is the price the buyer pays (a variant override may differ).
 */
export function productDiscount(
  product: Pick<Product, "compareAtPriceKobo" | "discountPercent" | "discountTagColor">,
  activePriceKobo: number,
): { percent: number; originalKobo: number; color: (typeof DISCOUNT_TAG_COLORS)[number] } | null {
  const original = product.compareAtPriceKobo;
  if (!original || original <= activePriceKobo) return null;
  const percent = Math.round((1 - activePriceKobo / original) * 100);
  if (percent <= 0) return null;
  return { percent, originalKobo: original, color: tagColorOf(product.discountTagColor) };
}

/**
 * Stored prices for a product. `normalKobo` is the price before any discount.
 * With a percent, the buyer pays the discounted price and the normal price is kept as the crossed-out one.
 */
export function discountPricing(
  normalKobo: number,
  percent: number | null,
): { priceKobo: number; compareAtPriceKobo?: number } {
  if (!percent) return { priceKobo: normalKobo };
  return { priceKobo: discountedKobo(normalKobo, percent), compareAtPriceKobo: normalKobo };
}
