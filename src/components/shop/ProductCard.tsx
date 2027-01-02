"use client";

import { optimizedImageUrl } from "@/lib/cloudinary/image";
import { ProductImage } from "@/components/shop/ProductImage";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Heart, MapPin } from "lucide-react";
import type { Product } from "@/types/store";
import { formatNaira } from "@/lib/utils/currency";
import { formatCompactCount } from "@/lib/utils/format-count";
import { getProductTotalStock, getUniqueColors, productStateId } from "@/lib/utils/catalog";
import { useAccountStore } from "@/lib/store/account-store";
import { stateName } from "@/lib/constants/nigeria-states";
import { productDiscount } from "@/lib/utils/discount";
import { DiscountTag } from "@/components/shop/DiscountTag";

interface ProductCardProps {
  product: Product;
  showQuickSelect?: boolean;
  /** For narrow cards on phones: smaller like button, no photo arrows, location under the name. From tablets up, only the smaller discount tag and its position apply. */
  compact?: boolean;
}

export function ProductCard({
  product,
  showQuickSelect = false,
  compact = false,
}: ProductCardProps) {
  const liked = useAccountStore((s) => s.likedIds.includes(product.id));
  const serverLikeTotal = useAccountStore((s) => s.countOverrides[product.id]);
  const toggleLike = useAccountStore((s) => s.toggleLike);
  const locationStateId = productStateId(product);
  const baseLikeTotal = (product.likeBoost ?? 0) + (product.likeCount ?? 0);
  const likeTotal = serverLikeTotal ?? baseLikeTotal;
  const [likePulse, setLikePulse] = useState(false);

  useEffect(() => {
    if (!likePulse) return;
    const timer = setTimeout(() => setLikePulse(false), 250);
    return () => clearTimeout(timer);
  }, [likePulse]);

  function handleLikeClick() {
    setLikePulse(true);
    toggleLike(product.id, baseLikeTotal);
  }

  const discount = productDiscount(product, product.priceKobo);
  const uniqueColors = getUniqueColors(product.variants);
  const [selectedColor, setSelectedColor] = useState<string>(
    uniqueColors[0]?.color ?? "",
  );
  // The photo shown on the card. Color dots and arrows both change this.
  const [imageIndex, setImageIndex] = useState<number>(
    uniqueColors[0]?.imageIndex ?? 0,
  );

  const activeImage = product.images[imageIndex] ?? product.images[0];
  const totalStock = getProductTotalStock(product);
  const hasMultipleImages = product.images.length > 1;

  function selectColor(color: string, index?: number) {
    setSelectedColor(color);
    if (
      typeof index === "number" &&
      index >= 0 &&
      index < product.images.length
    ) {
      setImageIndex(index);
    }
  }

  function showImage(step: number) {
    const count = product.images.length;
    if (count === 0) return;
    const next = (imageIndex + step + count) % count;
    setImageIndex(next);
    // Keep the color dot in step with the photo when one matches it.
    const match = uniqueColors.find((c) => c.imageIndex === next);
    if (match) setSelectedColor(match.color);
  }

  return (
    <article className="group flex flex-col">
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl bg-[#E3DCCF]">
        <Link
          href={`/shop/product/${product.slug}`}
          className="relative block h-full w-full"
          aria-label={`View ${product.name}`}
        >
          <ProductImage
            src={optimizedImageUrl(activeImage?.url || "/images/placeholder-product.svg", 800)}
            alt={activeImage?.alt || product.name}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        </Link>

        {hasMultipleImages && (
          <>
            <button
              type="button"
              onClick={() => showImage(-1)}
              aria-label={`Previous image of ${product.name}`}
              className={`absolute top-1/2 left-2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-[#DED9D0] bg-white/90 text-[#111111] shadow-sm transition hover:bg-white lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100 ${compact ? "max-sm:hidden" : ""}`}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => showImage(1)}
              aria-label={`Next image of ${product.name}`}
              className={`absolute top-1/2 right-2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-[#DED9D0] bg-white/90 text-[#111111] shadow-sm transition hover:bg-white lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100 ${compact ? "max-sm:hidden" : ""}`}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}

        {totalStock <= 0 && (
          <span className={`absolute left-3 z-10 rounded-full bg-[#111111]/85 px-3 py-1.5 text-xs font-semibold text-white ${
              compact ? "top-3 max-sm:top-auto max-sm:bottom-1.5 max-sm:left-1.5" : "top-3"
            }`}>
            Sold out
          </span>
        )}

        <button
          type="button"
          onClick={handleLikeClick}
          aria-label={
            liked ? `Unlike ${product.name}` : `Like ${product.name}`
          }
          aria-pressed={liked}
          className={`absolute top-3 right-3 z-10 flex h-8 items-center gap-1 rounded-full bg-white/95 px-2.5 text-[#111111] shadow-xs transition hover:scale-105 active:scale-95 ${
            compact ? "max-sm:top-1.5 max-sm:right-1.5 max-sm:px-2" : ""
          }`}
        >
          <Heart
            className={`h-4 w-4 transition-transform duration-200 ease-out ${
              likePulse ? "scale-150" : "scale-100"
            } ${liked ? "fill-red-600 text-red-600" : "stroke-[1.75]"}`}
          />
          <span className="text-[11px] font-semibold tabular-nums">{formatCompactCount(likeTotal)}</span>
        </button>
      </div>

      <div className="mt-3 flex flex-1 flex-col">
        <div className={`flex min-w-0 items-center justify-between gap-2 px-1 ${
            compact ? "max-sm:flex-col max-sm:items-start max-sm:gap-0.5" : ""
          }`}>
          <Link
            href={`/shop/product/${product.slug}`}
            className="max-w-full min-w-0 truncate text-sm font-semibold text-[#111111] transition hover:text-[#0F7A56]"
          >
            {product.name}
          </Link>
          {locationStateId && (
            <p className={`flex max-w-[45%] min-w-0 shrink-0 items-center gap-1 text-[11px] text-[#6E6A63] ${
                compact ? "max-sm:max-w-full" : ""
              }`}>
              <MapPin className="h-3.5 w-3.5 shrink-0 text-green-600" aria-hidden />
              <span className="truncate">{stateName(locationStateId)}</span>
            </p>
          )}
        </div>
        {compact ? (
          // Narrow cards: sale price on its own line, then the old price on the left and the tag on the right.
          <div className="mt-0.5 flex flex-col pl-1 sm:pr-1">
            <span className="text-sm font-bold text-[#0B5A40]">
              {formatNaira(product.priceKobo)}
            </span>
            {discount && (
              <div className="flex flex-wrap items-center justify-between gap-x-1 gap-y-0.5">
                <span className="text-xs text-[#9E9990] line-through max-sm:text-[10px]">
                  {formatNaira(discount.originalKobo)}
                </span>
                <DiscountTag percent={discount.percent} color={discount.color} small className="shrink-0" />
              </div>
            )}
          </div>
        ) : (
          <div className="mt-0.5 flex items-start justify-between gap-2 px-1">
            <div className="flex min-w-0 flex-col">
              <span className="text-sm font-bold text-[#0B5A40]">
                {formatNaira(product.priceKobo)}
              </span>
              {discount && (
                <span className="text-xs text-[#9E9990] line-through">
                  {formatNaira(discount.originalKobo)}
                </span>
              )}
            </div>
            {discount && <DiscountTag percent={discount.percent} color={discount.color} className="shrink-0" />}
          </div>
        )}
        {uniqueColors.length > 0 && (
          /* One line on every card; many colours swipe sideways. The padding keeps the selected ring whole. */
          <div className="mt-1 flex flex-nowrap items-center gap-1.5 overflow-x-auto px-1 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {uniqueColors.map((swatch) => {
              const isActive = selectedColor === swatch.color;
              return (
                <button
                  key={swatch.color}
                  type="button"
                  onClick={() => selectColor(swatch.color, swatch.imageIndex)}
                  title={swatch.color}
                  aria-label={`Select color ${swatch.color}`}
                  className={`h-3 w-3 shrink-0 rounded-full border border-black/15 transition ${
                    isActive ? "ring-1 ring-[#111111] ring-offset-2" : ""
                  }`}
                  style={{ backgroundColor: swatch.colorHex }}
                />
              );
            })}
          </div>
        )}

        {showQuickSelect && (
          <div className="mt-auto pt-3">
            <Link
              href={`/shop/product/${product.slug}`}
              className={`inline-flex h-11 w-full items-center justify-center rounded-full px-2 text-xs font-semibold transition sm:px-4 sm:text-sm ${
                totalStock > 0
                  ? "bg-brand text-white hover:bg-brand-hover"
                  : "border border-[#DED9D0] text-[#111111] hover:border-[#0F7A56] hover:bg-[#EFFAF5]"
              }`}
            >
              {totalStock > 0 ? "Select size & buy" : "View details"}
            </Link>
          </div>
        )}
      </div>
    </article>
  );
}
