import { NextResponse } from "next/server";
import { limitRequests } from "@/lib/utils/rate-limit";
import { z } from "zod";
import { verifyUserRequest } from "@/lib/firebase/require-user";
import { RefundError, submitRefundBankDetails } from "@/lib/sellers/refunds";

export const dynamic = "force-dynamic";

const schema = z.object({
  orderCode: z.string().trim().min(3).max(40),
  phone: z.string().trim().min(7).max(20),
  buyerCode: z.string().trim().max(20).optional(),
  refundId: z.string().min(1).max(80),
  bankCode: z.string().trim().min(1).max(20),
  bankName: z.string().trim().min(1).max(120),
  accountNumber: z.string().trim().regex(/^\d{10}$/, "Account number must be exactly 10 digits."),
});

/** Customer sends the bank account for a refund. Needs the order code, checkout phone, and a sign-in or the emailed code. */
export async function POST(request: Request) {
  const limited = limitRequests(request, "refund-details", 20);
  if (limited) return limited;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check your details." }, { status: 400 });
  }
  // A signed-in buyer needs no code. A missing or expired sign-in just means the code is asked for.
  const user = request.headers.get("authorization") ? await verifyUserRequest(request) : null;
  const proof = { uid: user?.ok ? user.uid : undefined, code: parsed.data.buyerCode };

  try {
    const { orderCode, phone, refundId, bankCode, bankName, accountNumber } = parsed.data;
    const refund = await submitRefundBankDetails({ orderCode, phone, refundId, bankCode, bankName, accountNumber, proof });
    return NextResponse.json({ refund });
  } catch (error) {
    if (error instanceof RefundError) {
      return NextResponse.json({ error: error.message, needsCode: error.status === 403 }, { status: error.status });
    }
    throw error;
  }
}
