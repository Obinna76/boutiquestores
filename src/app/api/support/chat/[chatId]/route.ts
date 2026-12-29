import { NextResponse } from "next/server";
import { z } from "zod";
import {
  MAX_MESSAGE_LENGTH,
  SupportError,
  endCustomerChat,
  pollCustomerChat,
  postCustomerMessage,
} from "@/lib/support/chat-store";

export const dynamic = "force-dynamic";

const TOKEN_HEADER = "x-support-token";

const postSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("message"), text: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH) }),
  z.object({ action: z.literal("close") }),
]);

function errorResponse(error: unknown, label: string) {
  if (error instanceof SupportError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(label, error);
  return NextResponse.json({ error: "Something went wrong. Try again." }, { status: 500 });
}

/** Customer poll: chat status and messages after `after` (an ISO timestamp). */
export async function GET(request: Request, { params }: { params: Promise<{ chatId: string }> }) {
  const { chatId } = await params;
  const token = request.headers.get(TOKEN_HEADER) ?? "";
  const after = new URL(request.url).searchParams.get("after") ?? undefined;
  try {
    return NextResponse.json(await pollCustomerChat(chatId, token, after));
  } catch (error) {
    return errorResponse(error, "[support-poll]");
  }
}

/** Customer sends a message or ends the chat. */
export async function POST(request: Request, { params }: { params: Promise<{ chatId: string }> }) {
  const { chatId } = await params;
  const token = request.headers.get(TOKEN_HEADER) ?? "";
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const parsed = postSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Type a message to send." }, { status: 400 });
  }
  try {
    if (parsed.data.action === "close") {
      await endCustomerChat(chatId, token);
      return NextResponse.json({ ok: true });
    }
    const message = await postCustomerMessage(chatId, token, parsed.data.text);
    return NextResponse.json({ message });
  } catch (error) {
    return errorResponse(error, "[support-send]");
  }
}
