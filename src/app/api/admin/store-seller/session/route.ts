import { NextResponse } from "next/server";
import { getAdminAuth } from "@/lib/firebase/admin";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { getSellerById } from "@/lib/sellers/sellers";
import { STORE_SELLER_ID } from "@/lib/sellers/store-seller";

export const dynamic = "force-dynamic";

/** Admin only: a one-time sign-in for the store's seller account. It carries no admin powers. */
export async function POST(request: Request) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const auth = getAdminAuth();
  if (!auth) return NextResponse.json({ error: "Firebase is not configured." }, { status: 503 });
  if (!(await getSellerById(STORE_SELLER_ID))) {
    return NextResponse.json({ error: "The store's seller account has not been created yet." }, { status: 404 });
  }
  return NextResponse.json({ token: await auth.createCustomToken(STORE_SELLER_ID) });
}
