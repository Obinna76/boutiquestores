"use client";

import { useState } from "react";
import { requestBuyerCode } from "@/lib/tracking/order-lookup";

/** Asks for the private code emailed to the buyer, with a button to send it again. */
export function BuyerCodeField({
  orderCode,
  phone,
  value,
  onChange,
}: {
  orderCode: string;
  phone: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function send() {
    setSending(true);
    setMessage(null);
    try {
      await requestBuyerCode(orderCode, phone);
      setMessage("Check your email. The code can take a few minutes to arrive.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not send your code. Try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="text-sm text-[#4D4942]">
      <label className="block font-semibold text-[#111111]">
        Private code from your order email
        <input
          type="text"
          autoComplete="one-time-code"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={8}
          value={value}
          onChange={(event) => onChange(event.target.value.toUpperCase())}
          className="mt-1.5 h-12 w-full rounded-xl border border-[#DED9D0] bg-white px-3 text-base font-semibold tracking-[0.2em] text-[#111111] transition focus:border-[#0F7A56] focus:ring-2 focus:ring-[#0F7A56]/25 focus:outline-none"
        />
      </label>
      <p className="mt-2">
        Do not share it with the rider.{" "}
        <button type="button" onClick={send} disabled={sending} className="min-h-10 font-semibold text-brand underline underline-offset-4 disabled:opacity-60">
          {sending ? "Sending…" : "Email me the code"}
        </button>
      </p>
      {message && (
        <p role="status" className="mt-1">
          {message}
        </p>
      )}
    </div>
  );
}
