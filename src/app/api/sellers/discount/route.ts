import { NextResponse } from "next/server";
import { verifyUserRequest } from "@/lib/firebase/require-user";
import { updateSellerDiscount } from "@/lib/sellers/sellers";
import { sellerDiscountSchema } from "@/lib/sellers/schema";

export const dynamic = "force-dynamic";

/** The seller switches discounts on or off, or changes the default percent and tag colour. */
export async function PATCH(request: Request) {
  const check = await verifyUserRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await request.json().catch(() => null);
  const parsed = sellerDiscountSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the discount and try again." }, { status: 400 });
  }

  try {
    const seller = await updateSellerDiscount(check.uid, parsed.data);
    if (!seller) return NextResponse.json({ error: "You have not applied to sell yet." }, { status: 404 });
    return NextResponse.json({ seller });
  } catch (error) {
    console.error("[seller-discount]", error);
    return NextResponse.json({ error: "Could not save your discount. Try again." }, { status: 500 });
  }
}
