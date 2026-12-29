import { NextResponse } from "next/server";
import { heldInUnpaidOrdersKobo } from "@/lib/checkout/release-orders";
import { getAdminDb } from "@/lib/firebase/admin";
import { verifyUserRequest } from "@/lib/firebase/require-user";
import { WALLETS } from "@/lib/wallet/wallet";

export const dynamic = "force-dynamic";

/** The signed-in customer's wallet balance, for checkout. */
export async function GET(request: Request) {
  const user = await verifyUserRequest(request, "customer");
  if (!user.ok) return NextResponse.json({ error: user.error }, { status: user.status });
  const db = getAdminDb();
  if (!db) return NextResponse.json({ error: "Firebase is not configured." }, { status: 503 });
  try {
    const [wallet, heldKobo] = await Promise.all([
      db.collection(WALLETS).doc(user.uid).get(),
      heldInUnpaidOrdersKobo(user.uid),
    ]);
    return NextResponse.json({ balanceKobo: (wallet.data()?.balanceKobo as number | undefined) ?? 0, heldKobo });
  } catch (error) {
    console.error("[wallet]", error);
    return NextResponse.json({ error: "Could not load your wallet." }, { status: 500 });
  }
}
