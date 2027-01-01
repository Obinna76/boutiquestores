"use client";

import Image from "next/image";
import { useState } from "react";
import { Camera } from "lucide-react";
import { updateMyShopBanner, updateMyShopPhoto } from "@/lib/sellers/client";
import { uploadShopFrontImage } from "@/lib/cloudinary/upload";
import { Card } from "@/components/partner/workspace";
import type { Seller, ShopBanner } from "@/types/store";

const BANNERS: Array<{ value: ShopBanner; label: string }> = [
  { value: "default", label: "Default design" },
  { value: "photo", label: "My shop photo" },
];

/** The seller's shop photo, with a way to replace it, and the choice of what heads their shop page. */
export function ShopPhotoCard({ seller, onChange }: { seller: Seller; onChange: (seller: Seller) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState<ShopBanner | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const banner = seller.shopBanner ?? "default";

  async function chooseBanner(value: ShopBanner) {
    if (value === banner) return;
    setBannerError(null);
    setSaving(value);
    try {
      onChange(await updateMyShopBanner(value));
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : "Could not save your choice.");
    } finally {
      setSaving(null);
    }
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setSaved(false);
    setBusy(true);
    try {
      const image = await uploadShopFrontImage(file, seller.businessName);
      onChange(await updateMyShopPhoto({ publicId: image.publicId, url: image.url, alt: image.alt }));
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update your shop photo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Shop photo">
      <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl bg-[#EFEDE8]">
        {seller.shopFrontImage?.url && (
          <Image src={seller.shopFrontImage.url} alt={seller.shopFrontImage.alt} fill sizes="(max-width: 1024px) 100vw, 400px" className="object-cover" />
        )}
      </div>
      <label className="mt-3 inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-[#DED9D0] px-5 text-sm font-semibold transition focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand hover:border-brand hover:bg-[#F6FAF8]">
        <Camera className="h-4 w-4" aria-hidden />
        {busy ? "Uploading…" : "Change photo"}
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          disabled={busy}
          onChange={(event) => {
            void handleFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </label>
      {saved && (
        <p role="status" className="mt-2 text-sm font-semibold text-[#0B5A40]">
          Shop photo updated.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-rose-800">
          {error}
        </p>
      )}

      <fieldset className="mt-4 border-t border-[#F0EDE7] pt-4" disabled={saving !== null}>
        <legend className="sr-only">Shop page banner</legend>
        <p aria-hidden className="text-[13px] font-semibold text-[#111111]">
          Shop page banner
        </p>
        <div className="mt-2 grid grid-cols-2 gap-3">
          {BANNERS.map((option) => {
            const src = option.value === "photo" ? seller.shopFrontImage?.url : "/images/shop-banner.webp";
            return (
              <label key={option.value} className="cursor-pointer text-center text-sm font-medium">
                <input
                  type="radio"
                  name="shop-banner"
                  className="peer sr-only"
                  checked={(saving ?? banner) === option.value}
                  onChange={() => void chooseBanner(option.value)}
                />
                <span className="relative block aspect-[16/9] overflow-hidden rounded-xl bg-[#EFEDE8] ring-offset-2 peer-checked:ring-2 peer-checked:ring-brand peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-brand">
                  {src && <Image src={src} alt="" fill sizes="200px" className="object-cover" />}
                </span>
                <span className="mt-2 block peer-checked:font-bold">{option.label}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      {bannerError && (
        <p role="alert" className="mt-2 text-sm text-rose-800">
          {bannerError}
        </p>
      )}
    </Card>
  );
}
