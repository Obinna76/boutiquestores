import { NextResponse } from "next/server";
import { releaseOwnUnpaidOrders } from "@/lib/checkout/release-orders";
import { verifyUserRequest } from "@/lib/firebase/require-user";

export const dynamic = "force-dynamic";

/** Cancels the customer's own unpaid orders so the wallet money in them can be used again. */
export async function POST(request: Request) {
  const user = await verifyUserRequest(request, "customer");
  if (!user.ok) return NextResponse.json({ error: user.error }, { status: user.status });
  try {
    return NextResponse.json({ released: await releaseOwnUnpaidOrders(user.uid) });
  } catch (error) {
    console.error("[wallet-release]", error);
    return NextResponse.json({ error: "Could not release your wallet money. Try again." }, { status: 500 });
  }
}
