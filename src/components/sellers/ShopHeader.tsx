import Image from "next/image";
import { ShareOfferButton } from "@/components/offers/ShareOfferButton";
import { ShopBadge, shopSerif } from "@/components/sellers/ShopBadge";
import { ShopFollow } from "@/components/sellers/ShopFollow";
import VerifiedBadge from "@/components/ui/VerifiedBadge";
import { optimizedImageUrl } from "@/lib/cloudinary/image";
import type { PublicShop } from "@/lib/sellers/shops";
import type { ShopBanner } from "@/types/store";


const MOTTO = "Fashion • Style • Elegance";
const INTRO = "Trendy wears for every occasion.";

/** The top of a shop: a banner (satin or the shop's photo) with the shop's round badge and name, then its followers and Follow button. */
export function ShopHeader({
  shop,
  itemCount,
  followerCount,
  banner,
}: {
  shop: PublicShop;
  itemCount: number;
  followerCount: number;
  banner: ShopBanner;
}) {
  const details = [
    ...(itemCount > 0 ? [`${itemCount} ${itemCount === 1 ? "item" : "items"}`] : []),
    ...(shop.location ? [shop.location] : []),
  ];

  return (
    <header>
      <div className="relative flex min-h-36 items-end justify-end bg-[#850F7C] pt-6 pb-3 sm:min-h-64 sm:pb-6">
        <Image
          src={banner === "photo" ? optimizedImageUrl(shop.imageUrl, 1600) : "/images/shop-banner.webp"}
          alt={banner === "photo" ? shop.imageAlt || shop.name : ""}
          fill
          priority
          sizes="(max-width: 768px) 100vw, 768px"
          className="object-cover"
        />

        <div className="relative w-[70%] bg-[#3D0340]/60 py-2 pr-3 pl-2 text-center sm:py-5">
          <p aria-hidden className={`${shopSerif.className} text-2xl leading-tight break-words text-[#FBE3A1] capitalize sm:text-5xl`}>
            {shop.name}
          </p>
          <p className="mt-1 flex items-center justify-center gap-1.5 text-[10px] font-medium whitespace-nowrap text-white before:h-px before:w-2.5 before:bg-current after:h-px after:w-2.5 after:bg-current sm:text-base sm:before:w-5 sm:after:w-5">
            {MOTTO}
          </p>
        </div>

        {/* The badge hangs over the bottom edge of the banner. */}
        <ShopBadge name={shop.name} className="absolute bottom-0 left-3 translate-y-1/4 sm:left-6" />
      </div>

      <div className="px-4 pt-9 pb-3 sm:px-6 sm:pt-14">
        <h1 className="flex items-center gap-1.5 font-sans text-lg font-extrabold tracking-tight text-[#111111] sm:text-2xl">
          <span className="min-w-0 break-words capitalize">{shop.name}</span>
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
