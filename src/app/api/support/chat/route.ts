import { NextResponse } from "next/server";
import { limitRequests } from "@/lib/utils/rate-limit";
import { z } from "zod";
import { verifyUserRequest } from "@/lib/firebase/require-user";
import {
  MAX_MESSAGE_LENGTH,
  SupportError,
  readAccountName,
  startCustomerChat,
  type CustomerDetails,
} from "@/lib/support/chat-store";

export const dynamic = "force-dynamic";

const startSchema = z.object({
  message: z.string().trim().max(MAX_MESSAGE_LENGTH).optional(),
  name: z.string().trim().min(2, "Enter your name.").max(80).optional(),
  email: z.string().trim().email("Enter a valid email address.").max(120).optional(),
});

/**
 * Customer asks for a specialist. Starts a waiting chat and returns the customer's token.
 * Signed-in customers are identified from their token. Guests must send a name and email.
 */
export async function POST(request: Request) {
  const limited = limitRequests(request, "support-start", 10);
  if (limited) return limited;

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const parsed = startSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check your details." }, { status: 400 });
  }

  let details: CustomerDetails;
  try {
    const account = request.headers.get("authorization") ? await verifyUserRequest(request, "any") : null;
    if (account?.ok) {
      const name = (await readAccountName(account.uid)) || parsed.data.name || "";
      details = { name: name || "Customer", email: account.email, uid: account.uid };
    } else {
      if (!parsed.data.name || !parsed.data.email) {
        return NextResponse.json(
          { error: "Enter your name and email so a specialist can reach you." },
          { status: 400 },
        );
      }
      details = { name: parsed.data.name, email: parsed.data.email, uid: null };
    }

    const chat = await startCustomerChat(details, parsed.data.message || undefined);
    return NextResponse.json(chat);
  } catch (error) {
    if (error instanceof SupportError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[support-start]", error);
    return NextResponse.json({ error: "Could not reach a specialist. Try WhatsApp." }, { status: 500 });
  }
}
