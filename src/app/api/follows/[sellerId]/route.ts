import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyUserRequest } from "@/lib/firebase/require-user";
import { FollowError, isFollowingShop, setShopFollow } from "@/lib/follows/follows";

export const dynamic = "force-dynamic";

const bodySchema = z.object({ following: z.boolean() });

type Context = { params: Promise<{ sellerId: string }> };

function failure(error: unknown, fallback: string) {
  if (error instanceof FollowError) return NextResponse.json({ error: error.message }, { status: error.status });
  console.error("[follows]", error);
  return NextResponse.json({ error: fallback }, { status: 500 });
}

/** Signed-in customer: whether they follow this shop. */
export async function GET(request: Request, { params }: Context) {
  const check = await verifyUserRequest(request, "customer");
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const { sellerId } = await params;
  try {
    return NextResponse.json({ following: await isFollowingShop(check.uid, sellerId) });
  } catch (error) {
    return failure(error, "Could not check this shop.");
  }
}

/** Signed-in customer follows or unfollows a shop. */
export async function POST(request: Request, { params }: Context) {
  const check = await verifyUserRequest(request, "customer");
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const { sellerId } = await params;
  try {
    return NextResponse.json(await setShopFollow(check.uid, sellerId, parsed.data.following));
  } catch (error) {
    return failure(error, "Could not save. Try again.");
  }
}
