import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { ReferralError, decideReferral } from "@/lib/referrals/referrals";

export const dynamic = "force-dynamic";

const schema = z.object({ action: z.enum(["approve", "block"]) });

/** Admin: pay a reward held for review, or block a referral. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  try {
    return NextResponse.json({ referral: await decideReferral((await params).id, parsed.data.action) });
  } catch (error) {
    if (error instanceof ReferralError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("[admin-referral]", error);
    return NextResponse.json({ error: "Could not update this referral." }, { status: 500 });
  }
}
