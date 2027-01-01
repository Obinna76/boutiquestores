import { NextResponse } from "next/server";
import { deleteExpiredChats } from "@/lib/support/chat-store";

export const dynamic = "force-dynamic";

/**
 * Daily job (scheduled in vercel.json). Deletes support chats and their messages 24 hours after
 * the last activity, or after 7 days when nobody answered. Vercel sends `Authorization: Bearer <CRON_SECRET>`.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET is not set." }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const deleted = await deleteExpiredChats();
  return NextResponse.json({ deleted });
}
