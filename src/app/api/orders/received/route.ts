import { NextResponse } from "next/server";
import { limitRequests } from "@/lib/utils/rate-limit";
import { z } from "zod";
import { verifyUserRequest } from "@/lib/firebase/require-user";
import { confirmReceivedByCustomer, OrderCompletionError } from "@/lib/sellers/order-completion";

export const dynamic = "force-dynamic";

const schema = z.object({
  orderCode: z.string().trim().min(3).max(40),
  phone: z.string().trim().min(7).max(20),
  buyerCode: z.string().trim().max(20).optional(),
});

/** Customer confirms they received their order. Needs the order code, checkout phone, and a sign-in or the emailed code. */
export async function POST(request: Request) {
  const limited = limitRequests(request, "order-received", 20);
  if (limited) return limited;

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter your order code and phone number." }, { status: 400 });
  }

  // A signed-in buyer needs no code. A missing or expired sign-in just means the code is asked for.
  const user = request.headers.get("authorization") ? await verifyUserRequest(request) : null;
  const proof = { uid: user?.ok ? user.uid : undefined, code: parsed.data.buyerCode };

  try {
    const order = await confirmReceivedByCustomer(parsed.data.orderCode, parsed.data.phone, proof);
    return NextResponse.json({ completedAt: order.completedAt });
  } catch (error) {
    if (error instanceof OrderCompletionError) {
      return NextResponse.json({ error: error.message, needsCode: error.status === 403 }, { status: error.status });
    }
    throw error;
  }
}
