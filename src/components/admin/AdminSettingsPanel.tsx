"use client";

import { useState } from "react";
import { Check, Save } from "lucide-react";
import { PageHead } from "@/components/partner/workspace";
import { STORE_NOTICE_MAX_LENGTH } from "@/lib/constants/store-status";
import type { StoreSettings } from "@/types/store";

interface AdminSettingsPanelProps {
  settings: StoreSettings;
  onSaveSettings: (partial: Partial<StoreSettings>) => Promise<void>;
}

export function AdminSettingsPanel({
  settings,
  onSaveSettings,
}: AdminSettingsPanelProps) {
  const [bankName, setBankName] = useState(settings.bankTransfer.bankName);
  const [accountName, setAccountName] = useState(
    settings.bankTransfer.accountName,
  );
  const [accountNumber, setAccountNumber] = useState(
    settings.bankTransfer.accountNumber,
  );
  const [announcement, setAnnouncement] = useState(
    settings.announcementBanner ?? "",
  );
  const [isOpen, setIsOpen] = useState(settings.isStoreOpen);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onSaveSettings({
        // Delivery fees are set on the Delivery Fees tab; keep the stored values as they are.
        enuguDeliveryFeeKobo: settings.enuguDeliveryFeeKobo,
        interstateDeliveryFeeKobo: settings.interstateDeliveryFeeKobo,
        bankTransfer: {
          bankName: bankName.trim(),
          accountName: accountName.trim(),
          accountNumber: accountNumber.trim(),
        },
        announcementBanner: announcement.trim(),
        isStoreOpen: isOpen,
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the settings. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <PageHead title="Store settings" subtitle="Delivery fees are set on the Centres page: a default for every order, with a separate fee for any state." />
      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-2xl border border-[#E9E5DC] bg-white p-6 shadow-[0_1px_2px_rgba(17,17,17,0.04)]"
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-sm font-semibold text-[#111111]">
              Bank name
            </label>
            <input
              type="text"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-3.5 text-base sm:text-sm text-[#111111] focus:border-brand focus:ring-2 focus:ring-brand/15 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-[#111111]">
              Account name
            </label>
            <input
              type="text"
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-3.5 text-base sm:text-sm text-[#111111] focus:border-brand focus:ring-2 focus:ring-brand/15 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-[#111111]">
              Account number
            </label>
            <input
              type="text"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-3.5 tabular-nums text-base sm:text-sm text-[#111111] focus:border-brand focus:ring-2 focus:ring-brand/15 focus:outline-none"
            />
          </div>
        </div>

        <div className="border-t border-[#E9E5DC] pt-4">
          <label htmlFor="store-notice" className="block text-sm font-semibold text-[#111111]">
            Storefront notice
          </label>
          <input
            id="store-notice"
            type="text"
            value={announcement}
            maxLength={STORE_NOTICE_MAX_LENGTH}
            onChange={(e) => setAnnouncement(e.target.value)}
            placeholder="e.g. Orders placed this weekend are packed on Monday"
            aria-describedby="store-notice-hint"
            className="mt-1.5 h-11 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-3.5 text-base sm:text-sm text-[#111111] focus:border-brand focus:ring-2 focus:ring-brand/15 focus:outline-none"
          />
          <p id="store-notice-hint" className="mt-1.5 text-sm text-[#6E6A63]">
            Shown at the top of every shop page. Leave it empty to show nothing. {announcement.length}/
            {STORE_NOTICE_MAX_LENGTH}
          </p>
        </div>

        <label
          className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 ${
            isOpen ? "border-[#CBE9DD] bg-[#EFFAF5]" : "border-[#F2D58A] bg-[#FFF9EA]"
          }`}
        >
          <input
            type="checkbox"
            role="switch"
            checked={isOpen}
            onChange={(e) => setIsOpen(e.target.checked)}
            aria-describedby="store-open-hint"
            className="mt-0.5 h-5 w-5 shrink-0 rounded accent-brand"
          />
          <span>
            <span className="block text-sm font-semibold text-[#111111]">
              {isOpen ? "Open for online orders" : "Closed for online orders"}
            </span>
            <span id="store-open-hint" className="mt-0.5 block text-sm text-[#5D5952]">
              {isOpen
                ? "Untick to stop new orders. Buyers can still look around."
                : "New orders are stopped once you save, and buyers see a closed message. Existing orders carry on."}
            </span>
          </span>
        </label>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-full bg-brand px-6 h-10 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Saving…" : "Save settings"}
          </button>
          {saved && (
            <span className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700">
              <Check className="h-3.5 w-3.5" />
              Saved
            </span>
          )}
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
        </div>
      </form>
    </div>
  );
}
