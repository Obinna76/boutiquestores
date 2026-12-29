import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyUserRequest } from "@/lib/firebase/require-user";
import { parseReferralCode } from "@/lib/referrals/model";
import { ReferralError, claimReferral } from "@/lib/referrals/referrals";

export const dynamic = "force-dynamic";

const schema = z.object({ code: z.string().max(200) });

/** Links the signed-in new customer to the owner of a referral code. */
export async function POST(request: Request) {
  const user = await verifyUserRequest(request, "customer");
  if (!user.ok) return NextResponse.json({ error: user.error }, { status: user.status });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  const code = parsed.success ? parseReferralCode(parsed.data.code) : null;
  if (!code) return NextResponse.json({ error: "Enter a valid referral code, for example ADA7K2M." }, { status: 400 });

  try {
    return NextResponse.json(await claimReferral(user.uid, code));
  } catch (error) {
    if (error instanceof ReferralError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[claim-referral]", error);
    return NextResponse.json({ error: "Could not save your referral code. Try again." }, { status: 500 });
  }
}
