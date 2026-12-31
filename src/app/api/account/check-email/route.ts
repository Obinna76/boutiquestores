import { NextResponse } from "next/server";
import { limitRequests } from "@/lib/utils/rate-limit";
import { newEmailProblem } from "@/lib/validation/email-domain";

export const dynamic = "force-dynamic";

/** Checks an email typed on the customer sign-up form. Never says whether an account already uses it. */
export async function POST(request: Request) {
  const limited = limitRequests(request, "check-email", 30);
  if (limited) return limited;
  const body = (await request.json().catch(() => null)) as { email?: unknown } | null;
  const problem = await newEmailProblem(typeof body?.email === "string" ? body.email : "");
  return NextResponse.json({ problem });
}
