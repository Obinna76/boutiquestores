import { NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import { SupportError, listOpenChats } from "@/lib/support/chat-store";

export const dynamic = "force-dynamic";

/** Admin: waiting and live support chats. */
export async function GET(request: Request) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: check.status });
  }
  try {
    return NextResponse.json({ chats: await listOpenChats() });
  } catch (error) {
    if (error instanceof SupportError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[admin-support-list]", error);
    return NextResponse.json({ error: "Could not load support chats." }, { status: 500 });
  }
}
