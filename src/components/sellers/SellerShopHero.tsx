import Image from "next/image";
import { MapPin, ShoppingBag, Tag } from "lucide-react";
import { ShareOfferButton } from "@/components/offers/ShareOfferButton";
import { optimizedImageUrl } from "@/lib/cloudinary/image";
import VerifiedBadge from "@/components/ui/VerifiedBadge";
import type { PublicShop } from "@/lib/sellers/shops";
import { formatNaira } from "@/lib/utils/currency";
import type { Product } from "@/types/store";

/** The top of a seller's page: shop photo, name, location and a short summary of what they sell. */
export function SellerShopHero({ shop, products }: { shop: PublicShop; products: Product[] }) {
  const words = shop.name.trim().split(/\s+/);
  const lastWord = words.pop();
  const nameStart = words.length > 0 ? `${words.join(" ")} ` : "";
  const facts = [
    ...(shop.location ? [{ icon: MapPin, label: shop.location }] : []),
    ...(products.length > 0
      ? [
          { icon: ShoppingBag, label: `${products.length} ${products.length === 1 ? "item" : "items"}` },
          { icon: Tag, label: `From ${formatNaira(Math.min(...products.map((p) => p.priceKobo)))}` },
        ]
      : []),
  ];

  return (
    <section className="relative overflow-hidden rounded-3xl bg-brand text-white sm:flex sm:min-h-80">
      <div className="relative aspect-[2/1] w-full sm:absolute sm:inset-y-0 sm:right-0 sm:aspect-auto sm:w-3/5">
        <Image
          src={optimizedImageUrl(shop.imageUrl, 1600)}
          alt={shop.imageAlt || shop.name}
          fill
          priority
          sizes="(max-width: 640px) 100vw, 750px"
          className="object-cover"
        />
        {/* Blends the photo into the green panel: upwards on phones, sideways from tablets up. */}
        <div aria-hidden className="absolute inset-0 bg-linear-to-t from-brand via-brand/10 to-transparent sm:bg-linear-to-r sm:via-brand/40" />
      </div>

      <div className="relative -mt-10 flex flex-col items-start px-5 pb-4 sm:mt-0 sm:w-3/5 sm:justify-center sm:p-10 lg:w-1/2">
        <h1 className="max-w-full font-sans text-3xl font-extrabold tracking-tight break-words sm:text-4xl lg:text-5xl">
          {nameStart}
          {/* Kept together so the tick never drops onto a line of its own. */}
          <span className="inline-flex max-w-full items-center gap-2">
            <span className="min-w-0">{lastWord}</span>
            <VerifiedBadge size={32} className="h-6 w-6 sm:h-8 sm:w-8" />
          </span>
        </h1>
        {/* On phones the share button sits at the right end of the last row of facts. From tablets up it has its own row. */}
        <div className="mt-3 flex w-full flex-wrap items-center gap-2 sm:mt-4 sm:flex-col sm:items-start sm:gap-6">
          {facts.length > 0 && (
            <ul className="contents sm:flex sm:flex-wrap sm:gap-2">
              {facts.map(({ icon: Icon, label }) => (
                <li
                  key={label}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-brand/70 px-3 py-1.5 text-xs font-semibold backdrop-blur-sm sm:text-sm"
                >
                  <Icon className="h-4 w-4 text-lime" aria-hidden />
                  {label}
                </li>
              ))}
            </ul>
          )}
          <ShareOfferButton path={`/${shop.slug}`} title={shop.name} className="max-sm:ml-auto max-sm:h-9 max-sm:px-4" />
        </div>
      </div>
    </section>
  );
}
