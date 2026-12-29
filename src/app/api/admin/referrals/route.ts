import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { getReferralOverview, saveReferralSettings } from "@/lib/referrals/referrals";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  try {
    return NextResponse.json(await getReferralOverview());
  } catch (error) {
    console.error("[admin-referrals]", error);
    return NextResponse.json({ error: "Could not load referrals. Try again." }, { status: 500 });
  }
}

const settingsSchema = z.object({
  enabled: z.boolean(),
  rewardKobo: z.number().int().min(100, "Enter a reward of at least ₦1.").max(10_000_000, "The reward can be at most ₦100,000."),
  minOrderKobo: z.number().int().min(0).max(1_000_000_000, "The minimum order is too high."),
});

export async function PUT(request: Request) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const parsed = settingsSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the amounts." }, { status: 400 });
  }
  try {
    await saveReferralSettings(parsed.data);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[admin-referrals]", error);
    return NextResponse.json({ error: "Could not save. Try again." }, { status: 500 });
  }
}
