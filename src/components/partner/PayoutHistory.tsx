"use client";

import { useEffect, useState } from "react";
import { PartnerCard } from "@/components/partner/ui";
import { Skeleton } from "@/components/ui/motion";
import { PayoutStatusPill } from "@/components/ui/PayoutStatusPill";
import { fetchMyPayouts } from "@/lib/payouts/client";
import type { Payout } from "@/lib/payouts/types";

function naira(kobo: number): string {
  return `₦${(kobo / 100).toLocaleString("en-NG", { minimumFractionDigits: kobo % 100 === 0 ? 0 : 2, maximumFractionDigits: 2 })}`;
}

/** Seller or rider: the automatic payouts for their orders. */
export function PayoutHistory() {
  const [payouts, setPayouts] = useState<Payout[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Load once on mount. Reading the list is a network call, not a synchronous state change.
  useEffect(() => {
    let active = true;
    fetchMyPayouts()
      .then((list) => {
        if (active) setPayouts(list);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load payouts.");
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <PartnerCard className="space-y-4 sm:p-5">
      <div>
        <h2 className="font-sans text-base font-bold text-[#111111]">Payouts</h2>
        <p className="mt-1 text-sm text-[#5D5952]">Paid to your payout account once the customer confirms receipt.</p>
      </div>

      {error && <p className="text-sm text-red-700">{error}</p>}
      {!error && payouts === null && (
        <div className="space-y-2" role="status" aria-label="Loading payouts">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-3/4" />
        </div>
      )}
      {payouts && payouts.length === 0 && <p className="rounded-xl bg-[#EFFAF5] px-4 py-6 text-center text-sm text-[#5D5952]">No payouts yet.</p>}

      {payouts && payouts.length > 0 && (
        <ul className="divide-y divide-[#F0EDE7]">
          {payouts.map((payout) => (
            <li key={payout.id} className="flex items-start justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#111111]">
                  {naira(payout.amountKobo)} <span className="font-normal text-[#6E6A63]">· Order {payout.orderCode}</span>
                </p>
                {payout.reason && <p className="mt-0.5 text-xs text-[#6E6A63]">{payout.reason}</p>}
              </div>
              <PayoutStatusPill status={payout.status} />
            </li>
          ))}
        </ul>
      )}
    </PartnerCard>
  );
}
