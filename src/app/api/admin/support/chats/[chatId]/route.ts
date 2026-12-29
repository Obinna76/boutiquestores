import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdminRequest } from "@/lib/firebase/require-admin";
import {
  MAX_MESSAGE_LENGTH,
  SupportError,
  closeChatAsAdmin,
  deleteChatAsAdmin,
  getAdminChat,
  joinChat,
  replyAsAdmin,
} from "@/lib/support/chat-store";

export const dynamic = "force-dynamic";

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("join") }),
  z.object({ action: z.literal("reply"), text: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH) }),
  z.object({ action: z.literal("close") }),
]);

function errorResponse(error: unknown, label: string) {
  if (error instanceof SupportError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(label, error);
  return NextResponse.json({ error: "Something went wrong. Try again." }, { status: 500 });
}

/** Admin: one chat with its messages after `after` (ISO timestamp). */
export async function GET(request: Request, { params }: { params: Promise<{ chatId: string }> }) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const { chatId } = await params;
  const after = new URL(request.url).searchParams.get("after") ?? undefined;
  try {
    return NextResponse.json(await getAdminChat(chatId, after));
  } catch (error) {
    return errorResponse(error, "[admin-support-chat]");
  }
}

/** Admin: permanently delete one chat and its messages. */
export async function DELETE(request: Request, { params }: { params: Promise<{ chatId: string }> }) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const { chatId } = await params;
  try {
    await deleteChatAsAdmin(chatId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error, "[admin-support-delete]");
  }
}

/** Admin: join a waiting chat, reply on a live chat, or close a chat. */
export async function POST(request: Request, { params }: { params: Promise<{ chatId: string }> }) {
  const check = await verifyAdminRequest(request);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: check.status });
  const { chatId } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Type a reply to send." }, { status: 400 });
  }

  try {
    switch (parsed.data.action) {
      case "join":
        await joinChat(chatId, check.uid);
        break;
      case "reply":
        await replyAsAdmin(chatId, check.uid, parsed.data.text);
        break;
      case "close":
        await closeChatAsAdmin(chatId);
        break;
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error, "[admin-support-action]");
  }
}
