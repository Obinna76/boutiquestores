import { NextResponse } from "next/server";
import { verifyUserRequest } from "@/lib/firebase/require-user";
import { selfieImageUrls } from "@/lib/business/selfie-server";
import { getRiderById } from "@/lib/riders/riders";

export const dynamic = "force-dynamic";

/** Signed links to the rider's own selfie frames. The request cannot name anyone else's. */
export async function POST(request: Request) {
  const check = await verifyUserRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });

  const frames = (await getRiderById(check.uid))?.selfie?.frames;
  if (!frames) return NextResponse.json({ error: "No selfie on file." }, { status: 404 });
  return NextResponse.json({ urls: selfieImageUrls(frames) });
}
