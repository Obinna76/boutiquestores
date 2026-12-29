import { NextResponse } from "next/server";
import { verifyUserRequest } from "@/lib/firebase/require-user";
import { ReferralError, getMyReferrals } from "@/lib/referrals/referrals";

export const dynamic = "force-dynamic";

/** The signed-in customer's code, wallet, friends and who referred them. */
export async function GET(request: Request) {
  const user = await verifyUserRequest(request, "customer");
  if (!user.ok) return NextResponse.json({ error: user.error }, { status: user.status });
  try {
    return NextResponse.json(await getMyReferrals(user.uid));
  } catch (error) {
    if (error instanceof ReferralError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[my-referrals]", error);
    return NextResponse.json({ error: "Could not load your referrals. Try again." }, { status: 500 });
  }
}
