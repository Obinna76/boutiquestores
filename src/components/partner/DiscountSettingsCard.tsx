"use client";

import { useState } from "react";
import type { SellerDiscountInput } from "@/lib/sellers/schema";
import { DISCOUNT_TAG_COLORS, DEFAULT_TAG_COLOR, tagColorOf, type DiscountTagColorId } from "@/lib/utils/discount";
import { DiscountTag } from "@/components/shop/DiscountTag";
import { ErrorLine, NoticeLine, PartnerCard, inputClass, labelClass } from "@/components/partner/ui";

const PRESETS = [10, 20, 30, 50] as const;
const DEFAULT_PERCENT = 20;
const SAMPLE_PRICE = 25000_00; // Kobo. Used only for the example line.

function sampleSale(percent: number) {
  return Math.round((SAMPLE_PRICE * (100 - percent)) / 100 / 100) * 100;
}

function naira(kobo: number) {
  return `₦${(kobo / 100).toLocaleString("en-NG")}`;
}

/**
 * Seller switch for shop discounts: on or off, the default percent, and the tag colour.
 * Switching on asks whether the default applies to all products or only new ones.
 */
export interface DiscountSetting {
  enabled: boolean;
  percent: number;
  tagColor: DiscountTagColorId;
}

/**
 * Used for a seller's shop and for the store's own products. `saveDiscount` sends the change
 * and returns the saved setting.
 */
export function DiscountSettingsCard({
  saved,
  saveDiscount,
  subject,
}: {
  saved?: DiscountSetting;
  saveDiscount: (input: SellerDiscountInput) => Promise<DiscountSetting>;
  /** Who this is for, e.g. "your products" or "the store's products". */
  subject: string;
}) {
  const [current, setCurrent] = useState<DiscountSetting | undefined>(saved);
  const [enabled, setEnabled] = useState(saved?.enabled ?? false);
  const [percent, setPercent] = useState<number>(saved?.percent ?? DEFAULT_PERCENT);
  const [customPercent, setCustomPercent] = useState<string>("");
  const [tagColor, setTagColor] = useState<DiscountTagColorId>(saved?.tagColor ?? DEFAULT_TAG_COLOR);
  const [askingScope, setAskingScope] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const dirty = !!current && (percent !== current.percent || tagColor !== current.tagColor);

  async function save(input: { enabled: boolean; percent: number; tagColor: DiscountTagColorId; applyToAll?: boolean }, message: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await saveDiscount(input);
      setCurrent(updated);
      setNotice(message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your discount.");
    } finally {
      setBusy(false);
    }
  }

  function onToggle(next: boolean) {
    setAskingScope(false);
    if (!next) {
      setEnabled(false);
      void save({ enabled: false, percent, tagColor }, "Discounts are off. Your products show their normal prices.");
      return;
    }
    setEnabled(true);
    setAskingScope(true);
  }

  async function chooseScope(applyToAll: boolean) {
    setAskingScope(false);
    await save(
      { enabled: true, percent, tagColor, applyToAll },
      applyToAll ? `Discounts are on for all ${subject}.` : `Discounts are on for ${subject} added from now on.`,
    );
  }

  function applyCustomPercent() {
    const n = Math.floor(Number(customPercent));
    if (!Number.isFinite(n) || n < 1 || n > 90) {
      setError("Enter a whole number from 1 to 90.");
      return;
    }
    setError(null);
    setPercent(n);
    setCustomPercent("");
  }

  const color = tagColorOf(tagColor);

  return (
    <PartnerCard className="space-y-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-sans text-base font-bold text-[#111111]">Discounts</h2>
          <p className="mt-1 text-xs text-[#6E6A63]">
            Show a sale price with the old price crossed out, and a tag such as &ldquo;{percent}% off&rdquo; on {subject}.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label="Turn discounts on or off"
          disabled={busy}
          onClick={() => onToggle(!enabled)}
          className={`relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-50 ${enabled ? "bg-[#0F7A56]" : "bg-[#DED9D0]"}`}
        >
          <span
            className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition ${enabled ? "left-[22px]" : "left-0.5"}`}
          />
        </button>
      </div>

      {askingScope && (
        <div className="space-y-3 rounded-xl border border-[#9FD4BF] bg-[#EFFAF5] p-4">
          <p className="text-sm font-semibold text-[#111111]">Which products should get {percent}% off?</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void chooseScope(true)}
              className="h-11 rounded-full bg-[#111111] px-4 text-xs font-semibold text-white hover:bg-[#2A2A2A] disabled:opacity-50"
            >
              All my products
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void chooseScope(false)}
              className="h-11 rounded-full border border-[#DED9D0] bg-white px-4 text-xs font-semibold text-[#111111] hover:border-[#0F7A56] disabled:opacity-50"
            >
              Only products I add from now on
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setAskingScope(false);
              setEnabled(false);
            }}
            className="text-xs font-semibold text-[#6E6A63] underline"
          >
            Cancel
          </button>
        </div>
      )}

      {enabled && !askingScope && (
        <div className="space-y-5">
          <div>
            <p className={labelClass}>Default discount</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={percent === p}
                  onClick={() => setPercent(p)}
                  className={`h-10 rounded-full px-4 text-xs font-semibold transition ${
                    percent === p ? "bg-brand text-white" : "border border-[#DED9D0] bg-white text-[#111111] hover:border-[#0F7A56]"
                  }`}
                >
                  {p}% off
                </button>
              ))}
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={customPercent}
                  onChange={(e) => setCustomPercent(e.target.value)}
                  placeholder="Other %"
                  aria-label="Other percent, 1 to 90"
                  className={`${inputClass} h-10 w-28`}
                />
                <button
                  type="button"
                  onClick={applyCustomPercent}
                  disabled={!customPercent}
                  className="h-10 rounded-full border border-[#DED9D0] px-4 text-xs font-semibold text-[#111111] hover:border-[#0F7A56] disabled:opacity-40"
                >
                  Use
                </button>
              </div>
            </div>
          </div>

          <div>
            <p className={labelClass}>Tag colour</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {DISCOUNT_TAG_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={tagColor === c.id}
                  onClick={() => setTagColor(c.id)}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left transition ${
                    tagColor === c.id ? "border-[#0F7A56] ring-1 ring-[#0F7A56]" : "border-[#DED9D0] hover:border-[#0F7A56]"
                  }`}
                >
                  <span className="text-xs font-semibold text-[#111111]">{c.name}</span>
                  <DiscountTag percent={percent} color={c} />
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F7F5F2] px-4 py-3">
            <p className="text-xs text-[#4D4942]">
              Example: <span className="font-semibold text-[#0B5A40]">{naira(sampleSale(percent))}</span>{" "}
              <span className="text-[#9E9990] line-through">{naira(SAMPLE_PRICE)}</span>{" "}
              <DiscountTag percent={percent} color={color} className="align-middle" />
            </p>
            <button
              type="button"
              disabled={busy || !dirty}
              onClick={() => void save({ enabled: true, percent, tagColor }, "Your discount is saved.")}
              className="h-10 rounded-full bg-[#111111] px-5 text-xs font-semibold text-white hover:bg-[#2A2A2A] disabled:opacity-40"
            >
              {busy ? "Saving…" : "Save discount"}
            </button>
          </div>
          <p className="text-[11px] text-[#6E6A63]">
            Changes go live straight away and do not need store approval. Products that chose their own discount keep it.
          </p>
        </div>
      )}

      <ErrorLine message={error} />
      <NoticeLine message={notice} />
    </PartnerCard>
  );
}
