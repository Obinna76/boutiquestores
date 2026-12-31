import { NextResponse } from "next/server";
import { verifyOfficerRequest } from "@/lib/firebase/require-officer";
import { getOfficerCentreChanges, getOfficerCentreData } from "@/lib/officers/centre-data";
import { parseSince } from "@/lib/data/changed-since";

export const dynamic = "force-dynamic";

/** Officer: this state's centre data only. With `?since=`, only what changed after that time. */
export async function GET(request: Request) {
  const check = await verifyOfficerRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  try {
    const since = parseSince(new URL(request.url).searchParams.get("since"));
    return NextResponse.json(since ? await getOfficerCentreChanges(check.state, since) : await getOfficerCentreData(check.state));
  } catch (error) {
    console.error("[officer-centre]", error);
    return NextResponse.json({ error: "Could not load the centre. Try again." }, { status: 500 });
  }
}
