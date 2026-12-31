"use client";

import { useEffect, useState } from "react";
import { fetchMyReferralCode, referralLink, referralMessage } from "@/lib/referrals/client";
import { useAccountStore } from "@/lib/store/account-store";

const BUTTON =
  "inline-flex h-11 items-center rounded-full bg-ink px-7 text-sm font-semibold text-white transition hover:bg-[#2A2A2A] disabled:opacity-60";

/** A post's button that shares the customer's own referral link. Visitors are asked to log in first. */
export function ReferralShareButton({ label }: { label: string }) {
  const status = useAccountStore((s) => s.status);
  const uid = useAccountStore((s) => s.user?.uid);
  const isPartner = useAccountStore((s) => s.isPartner);
  const openAuth = useAccountStore((s) => s.openAuth);

  // Business accounts have no referral link.
  if (isPartner) return null;
  if (status === "signed_in" && uid) return <ShareOwnLink key={uid} label={label} />;
  return (
    <button type="button" disabled={status === "loading"} onClick={() => openAuth("login")} className={BUTTON}>
      {label}
    </button>
  );
}

function ShareOwnLink({ label }: { label: string }) {
  const [code, setCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // Loaded before the tap: iPhones block the share menu when a request has to finish first.
  useEffect(() => {
    let active = true;
    fetchMyReferralCode()
      .then((value) => active && setCode(value))
      .catch((err: unknown) => active && setError(err instanceof Error ? err.message : "Could not load your link."));
    return () => {
      active = false;
    };
  }, [attempt]);

  async function share(ownCode: string) {
    setError(null);
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "9ja Boutique Stores", text: referralMessage(ownCode) });
        return;
      } catch (err) {
        // The customer closed the share menu. Any other failure falls back to copying.
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(referralLink(ownCode));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError(`Could not copy. Your link is ${referralLink(ownCode)}`);
    }
  }

  function retry() {
    setError(null);
    setAttempt((n) => n + 1);
  }

  return (
    <>
      <button
        type="button"
        disabled={!code && !error}
        onClick={() => (code ? void share(code) : retry())}
        className={BUTTON}
      >
        {copied ? "Link copied" : !code && error ? "Try again" : label}
      </button>
      {error && (
        <p role="alert" className="order-last w-full text-sm break-words text-red-700">
          {error}
        </p>
      )}
    </>
  );
}
