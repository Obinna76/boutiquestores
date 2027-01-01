import Image from "next/image";
import { Dancing_Script } from "next/font/google";
import { ShareOfferButton } from "@/components/offers/ShareOfferButton";
import { ShopFollow } from "@/components/sellers/ShopFollow";
import VerifiedBadge from "@/components/ui/VerifiedBadge";
import { optimizedImageUrl } from "@/lib/cloudinary/image";
import type { PublicShop } from "@/lib/sellers/shops";

const script = Dancing_Script({ subsets: ["latin"], weight: "700" });

const MOTTO = "Fashion · Style · Elegance";
const INTRO = "Trendy wears for every occasion.";

function Hanger({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 48 28" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M21 6.5a3.5 3.5 0 1 1 4.6 3.3c-1 .4-1.6 1-1.6 2.2v1L44 23c1.6.9 1 3-.8 3H4.8C3 26 2.4 23.9 4 23l20-10" />
    </svg>
  );
}

/** The top of a shop: a banner with the shop's round badge and name, then its followers and Follow button. */
export function ShopHeader({ shop, itemCount, followerCount }: { shop: PublicShop; itemCount: number; followerCount: number }) {
  const details = [
    ...(itemCount > 0 ? [`${itemCount} ${itemCount === 1 ? "item" : "items"}`] : []),
    ...(shop.location ? [shop.location] : []),
  ];

  return (
    <header>
      <div className="relative flex min-h-32 items-center gap-3 overflow-hidden bg-[#6D1670] px-4 py-5 sm:min-h-52 sm:gap-6 sm:px-6">
        {/* The shop's own photo, tinted purple. */}
        <Image
          src={optimizedImageUrl(shop.imageUrl, 1200)}
          alt={shop.imageAlt || shop.name}
          fill
          priority
          sizes="(max-width: 768px) 100vw, 768px"
          className="object-cover"
        />
        <div aria-hidden className="absolute inset-0 bg-linear-to-r from-[#3D0A52]/95 via-[#6D1670]/85 to-[#8A1E7A]/75" />

        <div aria-hidden className="relative flex h-24 w-24 shrink-0 flex-col items-center justify-center rounded-full border-2 border-[#E8C266] bg-[#111111] px-2 text-center text-[#E8C266] sm:h-36 sm:w-36">
          <Hanger className="w-9 sm:w-14" />
          <span className={`${script.className} line-clamp-2 text-sm leading-tight break-words sm:text-xl`}>{shop.name}</span>
        </div>

        <div className="relative min-w-0 flex-1 text-center text-[#F6DC9A]">
          <p aria-hidden className={`${script.className} text-2xl leading-tight break-words sm:text-5xl`}>
            {shop.name}
          </p>
          <p className="mt-1.5 flex items-center gap-2 text-[10px] font-medium whitespace-nowrap text-white before:h-px before:flex-1 before:bg-[#E8C266] after:h-px after:flex-1 after:bg-[#E8C266] sm:text-sm">
            {MOTTO}
          </p>
        </div>
      </div>

      <div className="px-4 pt-4 pb-3 sm:px-6">
        <h1 className="flex items-center gap-1.5 font-sans text-lg font-extrabold tracking-tight text-[#111111] sm:text-2xl">
          <span className="min-w-0 break-words">{shop.name}</span>
          <VerifiedBadge size={18} />
        </h1>
        <p className="mt-0.5 text-sm text-[#333333]">{INTRO}</p>
        <ShopFollow sellerId={shop.id} initialCount={followerCount} details={details}>
          <ShareOfferButton path={`/${shop.slug}`} title={shop.name} className="!rounded-lg !px-4" />
        </ShopFollow>
      </div>
    </header>
  );
}
