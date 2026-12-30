"use client";

import Image from "next/image";
import { useState } from "react";
import { Camera } from "lucide-react";
import { updateMyShopPhoto } from "@/lib/sellers/client";
import { uploadShopFrontImage } from "@/lib/cloudinary/upload";
import { Card } from "@/components/partner/workspace";
import type { Seller } from "@/types/store";

/** The shop photo buyers see on the landing page and the shop page, with a way to replace it. */
export function ShopPhotoCard({ seller, onChange }: { seller: Seller; onChange: (seller: Seller) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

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
    </Card>
  );
}
