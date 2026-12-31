import { NextResponse } from "next/server";
import { verifyRiderRequest } from "@/lib/firebase/require-rider";
import { packagesForRider } from "@/lib/collection/handover";
import { parseSince } from "@/lib/data/changed-since";

export const dynamic = "force-dynamic";

/** Rider: the packages handed to them, with buyer details. With `?since=`, only those on orders changed after that time. */
export async function GET(request: Request) {
  const check = await verifyRiderRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  try {
    const since = parseSince(new URL(request.url).searchParams.get("since"));
    return NextResponse.json(await packagesForRider(check.uid, since));
  } catch (error) {
    console.error("[rider-packages]", error);
    return NextResponse.json({ error: "Could not load your deliveries." }, { status: 500 });
  }
}
