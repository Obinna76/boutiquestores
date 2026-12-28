"use client";

import { useState } from "react";
import { Check, Save } from "lucide-react";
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
    <div className="max-w-3xl">
      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-2xl border border-[#ECE8E1] bg-surface p-6"
      >
        <h2 className="font-sans text-xl font-extrabold text-[#111111]">
          Store settings
        </h2>

        <p className="text-xs text-[#6E6A63]">
          Delivery fees are set on the Delivery Fees tab: a default for same-state and other-state orders, with optional per-state overrides.
        </p>

        <div className="grid gap-4 border-t border-[#ECE8E1] pt-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-[#111111]">
              Bank Name
            </label>
            <input
              type="text"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-3 text-xs text-[#111111]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#111111]">
              Account Name
            </label>
            <input
              type="text"
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-3 text-xs text-[#111111]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#111111]">
              Account Number
            </label>
            <input
              type="text"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-3 font-mono text-xs text-[#111111]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#111111]">
            Storefront Notice Banner
          </label>
          <input
            type="text"
            value={announcement}
            onChange={(e) => setAnnouncement(e.target.value)}
            className="mt-1.5 h-10 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-3 text-xs text-[#111111]"
          />
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-[#111111]">
          <input
            type="checkbox"
            checked={isOpen}
            onChange={(e) => setIsOpen(e.target.checked)}
            className="h-4 w-4 rounded accent-brand"
          />
          Boutique is open for online orders
        </label>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-full bg-brand px-6 py-2.5 text-xs font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Saving…" : "Save settings"}
          </button>
          {saved && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
              <Check className="h-3.5 w-3.5" />
              Saved
            </span>
          )}
          {error && (
            <p role="alert" className="text-xs text-red-700">
              {error}
            </p>
          )}
        </div>
      </form>
    </div>
  );
}
