import { NextResponse } from "next/server";
import { limitRequests } from "@/lib/utils/rate-limit";
import { z } from "zod";
import { findOrderByCodeAndPhone } from "@/lib/checkout/lookup-order";
import { sendBuyerCode } from "@/lib/notifications/events";

export const dynamic = "force-dynamic";

const schema = z.object({
  orderCode: z.string().trim().min(3).max(40),
  phone: z.string().trim().min(7).max(20),
});

/** Emails the buyer's private code to the address on the order. The code is never in the answer. */
export async function POST(request: Request) {
  const limited = limitRequests(request, "buyer-code", 10);
  if (limited) return limited;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter your order code and phone number." }, { status: 400 });
  }
  try {
    const order = await findOrderByCodeAndPhone(parsed.data.orderCode, parsed.data.phone);
    if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
    if (!(await sendBuyerCode(order))) {
      return NextResponse.json({ error: "This order has no email address. Message the store on WhatsApp for help." }, { status: 409 });
    }
    return NextResponse.json({ sent: true });
  } catch (error) {
    console.error("[buyer-code]", error);
    return NextResponse.json({ error: "Could not send your code. Try again." }, { status: 500 });
  }
}
