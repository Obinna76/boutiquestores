import { NextResponse } from "next/server";
import { cancelOverdueSellerItems } from "@/lib/sellers/delivery-deadline";
import { releaseStaleOrders, releaseStaleTransfers } from "@/lib/checkout/release-orders";
import { settleDueReferrals } from "@/lib/referrals/referrals";
import { finishMissingPayouts, retryDuePayouts } from "@/lib/payouts/payouts";
import { completeDueOrders } from "@/lib/sellers/order-completion";
import { alertAdmin, errorText } from "@/lib/notifications/admin-alert";
import { weeklyImageCleanup } from "@/lib/cloudinary/cleanup";
import { clearOldLimits } from "@/lib/utils/rate-limit";
import { retryFailedNotifications } from "@/lib/notifications/notify";

export const dynamic = "force-dynamic";

/** The whole job can take a while on a busy day. */
export const maxDuration = 300;

/** Each step runs on its own, so a problem in one never stops the next. */
const STEPS: [name: string, run: () => Promise<number>][] = [
  ["Cancel items from sellers who missed the deadline, and open refunds", () => cancelOverdueSellerItems()],
  ["Close orders whose 3-day confirmation window has ended", () => completeDueOrders()],
  ["Create payouts missing from closed orders", finishMissingPayouts],
  // Payouts that were held, waiting for an account, or failed, and old transfers still processing.
  ["Send waiting payouts", retryDuePayouts],
  ["Cancel unpaid card orders and return their stock", () => releaseStaleOrders()],
  ["Cancel unpaid bank transfer orders and return their stock", () => releaseStaleTransfers()],
  ["Pay referral rewards", settleDueReferrals],
  ["Send failed emails again", () => retryFailedNotifications()],
  ["Remove old request counters", clearOldLimits],
  ["Delete pictures unused for 15 days (Sundays)", () => weeklyImageCleanup()],
];

/**
 * Daily job (scheduled in vercel.json). Vercel sends `Authorization: Bearer <CRON_SECRET>`.
 * It runs at 08:30 UTC, just after the free database limit resets, so it always has reads to use.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_SECRET is not set." }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const done: Record<string, number> = {};
  const problems: string[] = [];
  for (const [name, run] of STEPS) {
    try {
      done[name] = await run();
    } catch (error) {
      console.error("[daily-job]", name, error);
      problems.push(`${name}: ${errorText(error)}`);
    }
  }
  if (problems.length > 0) {
    await alertAdmin("daily-job", "Part of the daily job failed", [
      "The other parts still ran. The failed parts are tried again tomorrow.",
      ...problems,
    ]);
  }
  return NextResponse.json({ done, problems }, { status: problems.length > 0 ? 500 : 200 });
}
