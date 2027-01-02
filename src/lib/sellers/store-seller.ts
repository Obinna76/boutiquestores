/**
 * Client-safe. The store's own seller account. It works like any seller's, except that it pays no commission,
 * gets no payouts (buyers already pay the store) and needs no bank account or selfie.
 * It has no password: the admin enters it from the admin dashboard.
 */
export const STORE_SELLER_ID = "ogobest-store";
export const STORE_SELLER_NAME = "Ogobest Boutique";

export function isStoreSeller(sellerId: string | undefined): boolean {
  return sellerId === STORE_SELLER_ID;
}

/** True for the store's own items. Items ordered before the store had a seller account name no seller. */
export function isStoreItem(sellerId: string | undefined): boolean {
  return !sellerId || isStoreSeller(sellerId);
}
