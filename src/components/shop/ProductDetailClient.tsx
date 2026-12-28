"use client";

import Link from "next/link";
import { ProductImage } from "@/components/shop/ProductImage";
import { useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from "lucide-react";
import { isShopAudience, listingTitle, productAudience, shopCategoryHref } from "@/lib/utils/audience";
import { productTypeName } from "@/lib/constants/product-types";
import { CATEGORY_TONES } from "@/lib/constants/category-tones";
import { CATEGORIES } from "@/lib/constants/store";
import { useCartStore } from "@/lib/store/cart-store";
import { useAccountStore } from "@/lib/store/account-store";
import { stateName } from "@/lib/constants/nigeria-states";
import { FALLBACK_DEFAULTS } from "@/lib/collection/fees";
import { previewDeliveryFeeKobo, useDeliveryTable } from "@/lib/collection/client";
import { findVariant, getUniqueColors, getUniqueSizes, productStateId } from "@/lib/utils/catalog";
import { formatNaira } from "@/lib/utils/currency";
import { buildProductWhatsAppUrl } from "@/lib/utils/whatsapp";
import type { Product } from "@/types/store";
import { ProductCard } from "@/components/shop/ProductCard";

interface ProductDetailClientProps {
  product: Product;
  relatedProducts: Product[];
}

export function ProductDetailClient({ product, relatedProducts }: ProductDetailClientProps) {
  const addItem = useCartStore((state) => state.addItem);
  const savedStateId = useAccountStore((s) => s.profile?.state ?? "");
  const deliveryTable = useDeliveryTable();
  const sellerStateId = productStateId(product);
  const productFeeKobo = previewDeliveryFeeKobo(deliveryTable, savedStateId, [sellerStateId]);

  const uniqueColors = useMemo(() => getUniqueColors(product.variants), [product.variants]);
  const uniqueSizes = useMemo(() => getUniqueSizes(product.variants), [product.variants]);

  // Pick initial in-stock variant when available
  const firstInStock = product.variants.find((v) => v.stock > 0) ?? product.variants[0];

  const [selectedColor, setSelectedColor] = useState<string>(firstInStock?.color ?? uniqueColors[0]?.color ?? "");
  const [selectedSize, setSelectedSize] = useState<string>(firstInStock?.size ?? uniqueSizes[0] ?? "");
  const [activeImageIndex, setActiveImageIndex] = useState<number>(firstInStock?.imageIndex ?? 0);
  const photoRef = useRef<HTMLDivElement>(null);
  const [quantity, setQuantity] = useState<number>(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  const activeVariant = findVariant(product.variants, selectedSize, selectedColor);

  const activePriceKobo = activeVariant?.priceOverrideKobo ?? product.priceKobo;
  const variantStock = activeVariant?.stock ?? 0;
  const isAvailable = Boolean(activeVariant && variantStock > 0);

  const discountPercent =
    product.compareAtPriceKobo && product.compareAtPriceKobo > activePriceKobo
      ? Math.round((1 - activePriceKobo / product.compareAtPriceKobo) * 100)
      : 0;

  const audience = productAudience(product);
  const shopAudience = isShopAudience(audience) ? audience : undefined;
  const categoryInfo = CATEGORIES.find((c) => c.slug === product.category);
  const displayImage = product.images[activeImageIndex] ?? product.images[0];

  function showPrevImage() {
    if (product.images.length === 0) return;
    setActiveImageIndex((activeImageIndex - 1 + product.images.length) % product.images.length);
  }

  function showNextImage() {
    if (product.images.length === 0) return;
    setActiveImageIndex((activeImageIndex + 1) % product.images.length);
  }

  function handleColorSelect(color: string, imageIndex?: number) {
    setSelectedColor(color);
    setQuantity(1);
    if (typeof imageIndex === "number" && imageIndex >= 0 && imageIndex < product.images.length) {
      setActiveImageIndex(imageIndex);
    }

    // On small screens the photo sits above the color row; bring it into view
    // so the user sees the color they picked.
    const photo = photoRef.current;
    if (photo && window.matchMedia("(max-width: 1023px)").matches) {
      const rect = photo.getBoundingClientRect();
      const fullyVisible = rect.top >= 0 && rect.bottom <= window.innerHeight;
      if (!fullyVisible) {
        photo.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }

    // Keep current size if it has stock in the new color; otherwise pick first in-stock size for this color
    const currentCombo = findVariant(product.variants, selectedSize, color);
    if (!currentCombo || currentCombo.stock <= 0) {
      const fallback = product.variants.find((v) => v.color === color && v.stock > 0);
      if (fallback) {
        setSelectedSize(fallback.size);
      }
    }
  }

  function handleSizeSelect(size: string) {
    setSelectedSize(size);
    setQuantity(1);
  }

  function handleAddToBag() {
    if (!activeVariant || variantStock <= 0) return;
    addItem({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      originState: productStateId(product),
      imageUrl: displayImage?.url || "/images/placeholder-product.svg",
      sku: activeVariant.sku,
      size: activeVariant.size,
      color: activeVariant.color,
      colorHex: activeVariant.colorHex,
      unitPriceKobo: activePriceKobo,
      quantity,
      maxStock: variantStock,
    });
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1800);
  }

  const whatsappUrl = buildProductWhatsAppUrl({
    productName: product.name,
    priceKobo: activePriceKobo,
    size: selectedSize,
    color: selectedColor,
  });

  return (
    <main className="bg-surface">
      {/* Main Product Section */}
      <section className="mx-auto max-w-7xl px-4 pt-2 pb-10 sm:px-6 sm:pt-4 sm:pb-14 lg:px-10">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-start lg:gap-12">
          {/* Left: Gallery */}
          <div className="lg:col-span-6">
            <div
              ref={photoRef}
              className="group relative aspect-[4/5] w-full scroll-mt-24 overflow-hidden rounded-3xl bg-[#E3DCCF]"
            >
              <ProductImage
                src={displayImage?.url || "/images/placeholder-product.svg"}
                alt={displayImage?.alt || product.name}
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />

              {product.images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={showPrevImage}
                    aria-label="Previous image"
                    className="absolute top-1/2 left-3 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[#DED9D0] bg-white/90 text-[#111111] shadow-sm transition hover:bg-white lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={showNextImage}
                    aria-label="Next image"
                    className="absolute top-1/2 right-3 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[#DED9D0] bg-white/90 text-[#111111] shadow-sm transition hover:bg-white lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>

            {product.images.length > 1 && (
              <div className="mt-3.5 grid grid-cols-4 gap-3">
                {product.images.map((img, idx) => {
                  const isActive = idx === activeImageIndex;
                  return (
                    <button
                      key={img.publicId || idx}
                      type="button"
                      onClick={() => setActiveImageIndex(idx)}
                      aria-label={`Show photo ${idx + 1}`}
                      aria-pressed={isActive}
                      className={`relative aspect-[4/5] overflow-hidden rounded-xl bg-[#E3DCCF] transition ${
                        isActive ? "ring-2 ring-[#0F7A56] ring-offset-2" : "opacity-75 hover:opacity-100"
                      }`}
                    >
                      <ProductImage src={img.url} alt={img.alt} sizes="120px" className="object-cover" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Variant Picker & Actions */}
          <div className="flex flex-col lg:col-span-6">
            {categoryInfo && (
              <Link
                href={shopCategoryHref(categoryInfo.slug, shopAudience, product.productType)}
                className={`self-start rounded-full px-3.5 py-1.5 text-xs font-semibold transition hover:underline ${CATEGORY_TONES[categoryInfo.slug].card} ${CATEGORY_TONES[categoryInfo.slug].text}`}
              >
                {audience === "unisex" ? `Unisex ${productTypeName(product.productType) ?? categoryInfo.name}` : listingTitle(categoryInfo.slug, shopAudience, product.productType)}
              </Link>
            )}

            <h1 className="mt-3 font-sans text-2xl font-extrabold tracking-tight text-balance text-[#111111] sm:text-4xl">
              {product.name}
            </h1>

            <div className="mt-3 flex flex-wrap items-center gap-3">
              <span className="text-2xl font-extrabold text-[#0B5A40] sm:text-3xl">{formatNaira(activePriceKobo)}</span>
              {product.compareAtPriceKobo && (
                <span className="text-base text-[#6E6A63] line-through">{formatNaira(product.compareAtPriceKobo)}</span>
              )}
              {discountPercent > 0 && (
                <span className="rounded-full bg-lime px-3 py-1 text-xs font-bold text-brand">
                  {discountPercent}% off
                </span>
              )}
            </div>

            <p className="mt-4 text-base leading-relaxed whitespace-pre-line text-[#5D5952]">{product.description}</p>

            {/* Color Selector */}
            {uniqueColors.length > 0 && (
              <div className="mt-6 border-t border-[#ECE8E1] pt-6">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="font-bold text-[#111111]">
                    Colour: <span className="font-normal text-[#6E6A63]">{selectedColor}</span>
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2.5">
                  {uniqueColors.map((swatch) => {
                    const isActive = selectedColor === swatch.color;
                    const colorHasStock = product.variants.some((v) => v.color === swatch.color && v.stock > 0);
                    return (
                      <button
                        key={swatch.color}
                        type="button"
                        onClick={() => handleColorSelect(swatch.color, swatch.imageIndex)}
                        title={swatch.color}
                        aria-label={`Select colour ${swatch.color}`}
                        aria-pressed={isActive}
                        className={`inline-flex items-center gap-2 rounded-full border h-11 px-4 text-sm font-medium transition ${
                          isActive
                            ? "border-[#0F7A56] bg-[#EFFAF5] text-[#0B5A40] ring-1 ring-[#0F7A56]"
                            : "border-[#DED9D0] bg-white text-[#111111] hover:border-[#0F7A56] hover:bg-[#EFFAF5]"
                        } ${!colorHasStock ? "opacity-50" : ""}`}
                      >
                        <span
                          className="h-4 w-4 rounded-full border border-black/15"
                          style={{ backgroundColor: swatch.colorHex }}
                        />
                        {swatch.color}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Size Selector (evaluated against selected Color) */}
            {uniqueSizes.length > 0 && (
              <div className="mt-6">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="font-bold text-[#111111]">
                    Size: <span className="font-normal text-[#6E6A63]">{selectedSize}</span>
                  </span>

                  {activeVariant ? (
                    variantStock > 3 ? (
                      <span className="rounded-full px-3 py-1 text-xs font-semibold bg-[#EFFAF5] text-[#0B5A40]">
                        In stock ({variantStock} available)
                      </span>
                    ) : variantStock > 0 ? (
                      <span className="rounded-full px-3 py-1 text-xs font-semibold bg-[#FFF3D1] text-[#6B4300]">
                        Only {variantStock} left
                      </span>
                    ) : (
                      <span className="rounded-full px-3 py-1 text-xs font-semibold bg-rose-50 text-rose-800">
                        Out of stock in {selectedColor}
                      </span>
                    )
                  ) : (
                    <span className="rounded-full bg-[#F4F1EC] px-3 py-1 text-xs font-semibold text-[#5D5952]">
                      Unavailable in {selectedColor}
                    </span>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {uniqueSizes.map((size) => {
                    const combo = findVariant(product.variants, size, selectedColor);
                    const comboInStock = Boolean(combo && combo.stock > 0);
                    const isActive = selectedSize === size;

                    return (
                      <button
                        key={size}
                        type="button"
                        disabled={!combo}
                        onClick={() => handleSizeSelect(size)}
                        aria-pressed={isActive}
                        className={`h-11 min-w-12 rounded-full border px-4 text-sm font-semibold transition ${
                          isActive
                            ? "border-brand bg-brand text-white"
                            : comboInStock
                              ? "border-[#DED9D0] bg-white text-[#111111] hover:border-[#0F7A56] hover:bg-[#EFFAF5]"
                              : "border-[#ECE8E1] bg-[#F7F5F2] text-[#7D7870] line-through"
                        } disabled:cursor-not-allowed disabled:opacity-40`}
                      >
                        {size}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quantity + Add to Bag + WhatsApp */}
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <div className="inline-flex h-13 items-center justify-between rounded-full border border-[#DED9D0] px-1.5 sm:w-36">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={!isAvailable || quantity <= 1}
                  className="flex h-10 w-10 items-center justify-center rounded-full text-[#111111] transition hover:bg-[#EFFAF5] disabled:opacity-35"
                  aria-label="Decrease quantity"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span aria-live="polite" className="text-base font-bold text-[#111111]">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(variantStock, q + 1))}
                  disabled={!isAvailable || quantity >= variantStock}
                  className="flex h-10 w-10 items-center justify-center rounded-full text-[#111111] transition hover:bg-[#EFFAF5] disabled:opacity-35"
                  aria-label="Increase quantity"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={!isAvailable}
                onClick={handleAddToBag}
                className="inline-flex h-13 w-full shrink-0 items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:bg-[#ECE8E1] disabled:text-[#5D5952] sm:w-auto sm:flex-1"
              >
                {addedFeedback ? (
                  <>
                    <Check className="h-4 w-4" />
                    Added to bag
                  </>
                ) : isAvailable ? (
                  <>
                    <ShoppingBag className="h-4 w-4" />
                    Add to bag · {formatNaira(activePriceKobo * quantity)}
                  </>
                ) : (
                  "Out of stock"
                )}
              </button>
            </div>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full border border-[#9FD4BF] px-5 text-sm font-semibold text-[#0B5A40] transition hover:border-[#0F7A56] hover:bg-[#EFFAF5]"
            >
              <MessageCircle className="h-4 w-4" />
              Ask about this on WhatsApp
            </a>

            {/* Keep these in step with what checkout offers: delivery only, paid through Paystack. */}
            <ul aria-label="Delivery and payment" className="mt-6 grid gap-3 sm:grid-cols-2">
              <li className="flex items-start gap-3 rounded-2xl bg-[#F1F7FE] p-4">
                <Truck className="mt-0.5 h-5 w-5 shrink-0 text-[#184F90]" aria-hidden />
                <div>
                  <p className="text-sm font-bold text-[#111111]">
                    {savedStateId ? `Delivery to ${stateName(savedStateId)}` : "Delivery to every state"}
                  </p>
                  <p className="mt-0.5 text-sm text-[#5D5952]">
                    {productFeeKobo != null
                      ? formatNaira(productFeeKobo)
                      : `${formatNaira(FALLBACK_DEFAULTS.sameStateKobo)} same state · ${formatNaira(FALLBACK_DEFAULTS.otherStateKobo)} other states`}
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3 rounded-2xl bg-[#EFFAF5] p-4">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#0B5A40]" aria-hidden />
                <div>
                  <p className="text-sm font-bold text-[#111111]">Secure payment</p>
                  <p className="mt-0.5 text-sm text-[#5D5952]">Card, bank transfer or USSD on Paystack</p>
                </div>
              </li>
              {sellerStateId && (
                <li className="flex items-start gap-3 rounded-2xl bg-[#FFF9EA] p-4 sm:col-span-2">
                  <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#6B4300]" aria-hidden />
                  <p className="text-sm font-bold text-[#111111]">Sold from {stateName(sellerStateId)}</p>
                </li>
              )}
            </ul>

            {activeVariant && (
              <p className="mt-4 text-xs text-[#6E6A63]">
                Product code: <span className="font-mono">{activeVariant.sku}</span>
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="border-t border-[#ECE8E1] bg-surface py-10 sm:py-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-sans text-xl font-extrabold tracking-tight text-[#111111] sm:text-2xl">
                You may also like
              </h2>
              <Link
                href="/shop"
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#EFFAF5] px-4 text-sm font-semibold text-[#0B5A40] transition hover:bg-[#D9F2E7]"
              >
                See all
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-6 sm:gap-y-10 lg:grid-cols-4">
              {relatedProducts.map((item) => (
                <ProductCard key={item.id} product={item} showQuickSelect />
              ))}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
