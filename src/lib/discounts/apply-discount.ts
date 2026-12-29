import "server-only";
import { FieldValue, type Firestore, type DocumentReference, type QueryDocumentSnapshot } from "firebase-admin/firestore";
import type { Product } from "@/types/store";
import type { SellerDiscountInput } from "@/lib/sellers/schema";
import { discountedKobo } from "@/lib/utils/discount";

/**
 * Brings a set of products in line with a discount setting. Used for a seller's own
 * products and for the store's own products. Price-only: approval and publishing are not touched.
 * - Off: every product goes back to its normal price.
 * - On: products that follow the default take the new percent and colour. With `applyToAll`,
 *   products with no discount choice of their own also join. Custom and "none" products are left alone.
 */
export async function applyDiscountToProducts(
  db: Firestore,
  docs: QueryDocumentSnapshot[],
  input: SellerDiscountInput,
): Promise<void> {
  const now = new Date().toISOString();
  const updates: { ref: DocumentReference; data: Record<string, unknown> }[] = [];

  for (const doc of docs) {
    const product = doc.data() as Partial<Product>;
    const original = product.compareAtPriceKobo ?? product.priceKobo;
    if (original === undefined) continue;

    if (!input.enabled) {
      if (product.compareAtPriceKobo === undefined && product.discountMode === undefined) continue;
      updates.push({
        ref: doc.ref,
        data: {
          priceKobo: original,
          compareAtPriceKobo: FieldValue.delete(),
          discountMode: FieldValue.delete(),
          discountPercent: FieldValue.delete(),
          discountTagColor: FieldValue.delete(),
          updatedAt: now,
        },
      });
      continue;
    }

    const followsDefault = product.discountMode === "default" || (product.discountMode === undefined && input.applyToAll);
    if (!followsDefault) continue;

    const salePrice = discountedKobo(original, input.percent);
    if (salePrice < 50000) continue; // Would fall below the ₦500 minimum; leave the product as it is.
    updates.push({
      ref: doc.ref,
      data: {
        priceKobo: salePrice,
        compareAtPriceKobo: original,
        discountMode: "default",
        discountPercent: input.percent,
        discountTagColor: input.tagColor,
        updatedAt: now,
      },
    });
  }

  for (let i = 0; i < updates.length; i += 450) {
    const batch = db.batch();
    updates.slice(i, i + 450).forEach((u) => batch.update(u.ref, u.data));
    await batch.commit();
  }
}
