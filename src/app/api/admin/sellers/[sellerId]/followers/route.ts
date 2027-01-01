import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { setSellerFollowerBoost } from "@/lib/sellers/sellers";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ followerBoost: z.number().int().min(0).max(10_000_000) });

/** Admin only: set a seller's starting followers. Real follows are counted separately and stay as they are. */
export async function PATCH(request: Request, { params }: { params: Promise<{ sellerId: string }> }) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a whole number from 0 to 10,000,000." }, { status: 400 });
  }

  const { sellerId } = await params;
  try {
    const seller = await setSellerFollowerBoost(sellerId, parsed.data.followerBoost);
    if (!seller) return NextResponse.json({ error: "Seller not found." }, { status: 404 });
    return NextResponse.json({ seller });
  } catch (error) {
    console.error("[seller-followers]", error);
    return NextResponse.json({ error: "Could not save the followers. Try again." }, { status: 500 });
  }
}
