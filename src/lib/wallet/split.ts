/** Client-safe wallet arithmetic. All money is in kobo. */

/** Paystack refuses very small charges, so a part-payment always leaves at least ₦100 for the card. */
export const MIN_CARD_CHARGE_KOBO = 10_000;

/** How much of an order the wallet pays, and what is left for Paystack. */
export function walletSplit(totalKobo: number, balanceKobo: number): { walletKobo: number; dueKobo: number } {
  let walletKobo = Math.max(0, Math.min(totalKobo, balanceKobo));
  const left = totalKobo - walletKobo;
  if (left > 0 && left < MIN_CARD_CHARGE_KOBO) walletKobo = Math.max(0, totalKobo - MIN_CARD_CHARGE_KOBO);
  return { walletKobo, dueKobo: totalKobo - walletKobo };
}

/** What the buyer pays in money: the order total minus what their wallet covered. */
export function amountDueKobo(order: { totalKobo: number; walletKobo?: number }): number {
  return order.totalKobo - (order.walletKobo ?? 0);
}

/** Wallet money used on an order that has not been given back yet. */
export function walletStillUsedKobo(order: { walletKobo?: number; walletReturnedKobo?: number }): number {
  return Math.max(0, (order.walletKobo ?? 0) - (order.walletReturnedKobo ?? 0));
}
