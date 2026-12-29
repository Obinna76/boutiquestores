import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { getAdminDb } from "@/lib/firebase/admin";
import { applyDiscountToProducts } from "@/lib/discounts/apply-discount";
import { sellerDiscountSchema } from "@/lib/sellers/schema";
import { STORE_SETTINGS_COLLECTION, STORE_SETTINGS_DOC_ID } from "@/lib/constants/store-status";

export const dynamic = "force-dynamic";

/** The store's own discount: switch on or off, default percent and tag colour, for the store's own products. */
export async function PATCH(request: Request) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const parsed = sellerDiscountSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the discount and try again." }, { status: 400 });
  }

  const db = getAdminDb();
  if (!db) return NextResponse.json({ error: "Firebase is not configured." }, { status: 503 });

  try {
    const setting = { enabled: parsed.data.enabled, percent: parsed.data.percent, tagColor: parsed.data.tagColor };
    await db.collection(STORE_SETTINGS_COLLECTION).doc(STORE_SETTINGS_DOC_ID).set({ discount: setting }, { merge: true });

    // The store's own products have no sellerId.
    const all = await db.collection("products").get();
    const storeDocs = all.docs.filter((doc) => !doc.data().sellerId);
    await applyDiscountToProducts(db, storeDocs, parsed.data);

    return NextResponse.json({ discount: setting });
  } catch (error) {
    console.error("[store-discount]", error);
    return NextResponse.json({ error: "Could not save the store discount. Try again." }, { status: 500 });
  }
}
