import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { nextSince, parseSince } from "@/lib/data/changed-since";
import { SupportError, listOpenChats } from "@/lib/support/chat-store";

export const dynamic = "force-dynamic";

/** Admin: waiting and live support chats. With `?since=`, only those with activity after that time. */
export async function GET(request: Request) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: check.status });
  }
  try {
    const since = parseSince(new URL(request.url).searchParams.get("since"));
    const asOf = nextSince();
    return NextResponse.json({ chats: await listOpenChats(since), asOf, everything: !since });
  } catch (error) {
    if (error instanceof SupportError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[admin-support-list]", error);
    return NextResponse.json({ error: "Could not load support chats." }, { status: 500 });
  }
}
