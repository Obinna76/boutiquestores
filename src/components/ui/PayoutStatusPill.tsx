import { PAYOUT_STATUS_LABEL, type PayoutStatus } from "@/lib/payouts/types";

const STATUS_CLASS: Record<PayoutStatus, string> = {
  queued: "bg-[#F0EDE7] text-[#4D4942]",
  held: "bg-amber-100 text-amber-900",
  no_bank: "bg-amber-100 text-amber-900",
  processing: "bg-[#DDEBFB] text-[#184F90]",
  paid: "bg-emerald-100 text-emerald-800",
  failed: "bg-rose-100 text-rose-800",
};

/** The colored status label for one payout. Shared by the admin and partner lists. */
export function PayoutStatusPill({ status }: { status: PayoutStatus }) {
  return <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_CLASS[status]}`}>{PAYOUT_STATUS_LABEL[status]}</span>;
}
