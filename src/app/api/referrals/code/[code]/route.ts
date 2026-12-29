import { NextResponse } from "next/server";
import { parseReferralCode } from "@/lib/referrals/model";
import { findCodeOwner } from "@/lib/referrals/referrals";

export const dynamic = "force-dynamic";

/** Checks a code typed at sign-up. Gives only the owner's first name. */
export async function GET(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  const code = parseReferralCode((await params).code);
  try {
    const owner = code ? await findCodeOwner(code) : null;
    if (!owner) return NextResponse.json({ error: "We could not find that referral code." }, { status: 404 });
    return NextResponse.json({ code, firstName: owner.firstName });
  } catch (error) {
    console.error("[referral-code]", error);
    return NextResponse.json({ error: "Could not check the code. Try again." }, { status: 500 });
  }
}
