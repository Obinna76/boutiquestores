import { NextResponse } from "next/server";
import { verifyUserRequest } from "@/lib/firebase/require-user";
import { ReferralError, getMyReferralCode } from "@/lib/referrals/referrals";

export const dynamic = "force-dynamic";

/** The signed-in customer's own referral code. */
export async function GET(request: Request) {
  const user = await verifyUserRequest(request, "customer");
  if (!user.ok) return NextResponse.json({ error: user.error }, { status: user.status });
  try {
    return NextResponse.json({ code: await getMyReferralCode(user.uid) });
  } catch (error) {
    if (error instanceof ReferralError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[my-referral-code]", error);
    return NextResponse.json({ error: "Could not load your link. Try again." }, { status: 500 });
  }
}
