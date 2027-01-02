"use client";

import { useEffect, useState, type FormEvent } from "react";
import { runWithFeedback } from "@/lib/store/feedback-store";
import { BuyerCodeField } from "@/components/tracking/BuyerCodeField";
import { BuyerCodeNeeded, fetchPublicBanks, submitRefundDetails, type PublicBank } from "@/lib/tracking/order-lookup";
import { formatNaira } from "@/lib/utils/currency";
import type { OrderRefund } from "@/types/store";

const inputClass =
  "mt-1.5 h-12 w-full rounded-xl border border-[#DED9D0] bg-white px-3 text-base font-normal text-[#111111] transition focus:border-[#0F7A56] focus:ring-2 focus:ring-[#0F7A56]/25 focus:outline-none sm:text-sm";

const STATUS_TEXT: Record<Exclude<OrderRefund["status"], "awaiting_bank_details">, string> = {
  pending_admin_approval: "Bank details received. The store is reviewing your refund.",
  approved: "Your refund is approved and is being sent to your bank account.",
  refunded: "Your refund has been sent to your bank account.",
  rejected: "This refund was not approved. Contact the store on WhatsApp for details.",
};

/** Refunds for seller items cancelled after the 48-hour deadline. */
export function RefundSection({
  orderCode,
  phone,
  refunds: initialRefunds,
}: {
  orderCode: string;
  phone: string;
  refunds: OrderRefund[];
}) {
  const [refunds, setRefunds] = useState(initialRefunds);
  return (
    <section aria-label="Refunds" className="space-y-3 rounded-2xl border border-[#F5E0AE] bg-[#FFF9EA] p-4 sm:p-5">
      {refunds.map((refund) =>
        refund.status === "awaiting_bank_details" ? (
          <RefundForm
            key={refund.id}
            orderCode={orderCode}
            phone={phone}
            refund={refund}
            onSent={(updated) => setRefunds((prev) => prev.map((r) => (r.id === updated.id ? updated : r)))}
          />
        ) : (
          <div key={refund.id} className="text-sm text-[#4D4942]">
            <p className="font-sans text-base font-bold text-[#111111]">Refund of {formatNaira(refund.amountKobo)}</p>
            <p className="mt-0.5">{STATUS_TEXT[refund.status]}</p>
          </div>
        ),
      )}
    </section>
  );
}

function RefundForm({
  orderCode,
  phone,
  refund,
  onSent,
}: {
  orderCode: string;
  phone: string;
  refund: OrderRefund;
  onSent: (refund: OrderRefund) => void;
}) {
  const [banks, setBanks] = useState<PublicBank[]>([]);
  const [bankCode, setBankCode] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [askCode, setAskCode] = useState(false);
  const [code, setCode] = useState("");

  useEffect(() => {
    fetchPublicBanks()
      .then(setBanks)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load banks."));
  }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const bankName = banks.find((b) => b.code === bankCode)?.name;
    if (!bankName) {
      setError("Choose your bank.");
      return;
    }
    setBusy(true);
    setError(null);
    await runWithFeedback(
      {
        processing: "Sending…",
        success: "Sent",
        message: "We have your bank details for the refund.",
        // The first time, the code box says what is needed, so no error is shown.
        ignore: (err) => {
          if (!(err instanceof BuyerCodeNeeded)) return false;
          setAskCode(true);
          return !askCode;
        },
      },
      async () =>
        onSent(
          await submitRefundDetails({
            orderCode,
            phone,
            refundId: refund.id,
            bankCode,
            bankName,
            accountNumber,
            buyerCode: code || undefined,
          }),
        ),
    );
    setBusy(false);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 text-sm text-[#4D4942]">
      <p className="font-sans text-base font-bold text-[#111111]">Refund of {formatNaira(refund.amountKobo)} is ready</p>
      <p>
        {refund.sellerId === ""
          ? "Your payment arrived after this order was cancelled."
          : "One of your sellers did not deliver in time, so those items were cancelled."}{" "}
        Enter the bank account you want the refund sent to.
      </p>
      <label className="block font-semibold text-[#111111]">
        Bank
        <select
          required
          value={bankCode}
          onChange={(e) => setBankCode(e.target.value)}
          className={inputClass}
          disabled={banks.length === 0}
        >
          <option value="">{banks.length === 0 ? "Loading banks…" : "Choose your bank"}</option>
          {banks.map((bank) => (
            <option key={bank.code} value={bank.code}>
              {bank.name}
            </option>
          ))}
        </select>
      </label>
      <label className="block font-semibold text-[#111111]">
        Account number
        <input
          type="text"
          inputMode="numeric"
          required
          maxLength={10}
          value={accountNumber}
          onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ""))}
          placeholder="10 digits"
          className={inputClass}
        />
      </label>
      {askCode && <BuyerCodeField orderCode={orderCode} phone={phone} value={code} onChange={setCode} />}
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy || (askCode && !code.trim())}
        className="h-12 w-full rounded-full bg-brand px-6 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60 sm:w-auto"
      >
        {busy ? "Sending…" : "Send bank details"}
      </button>
    </form>
  );
}
