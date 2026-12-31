import { NextResponse } from "next/server";
import { nextSince, parseSince } from "@/lib/data/changed-since";
import { authorizeApprovedSeller } from "@/lib/sellers/seller-auth";
import { listSellerOrders } from "@/lib/sellers/seller-orders";

export const dynamic = "force-dynamic";

/** Orders containing the seller's items. Shows only the seller's share. With `?since=`, only those changed after that time. */
export async function GET(request: Request) {
  const check = await authorizeApprovedSeller(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const since = parseSince(new URL(request.url).searchParams.get("since"));
  const asOf = nextSince();
  const orders = await listSellerOrders(check.seller.id, check.seller.state, since);
  return NextResponse.json({ orders, asOf, everything: !since });
}
