"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { X } from "lucide-react";
import { ProductImage } from "@/components/shop/ProductImage";
import { optimizedImageUrl } from "@/lib/cloudinary/image";
import { useCartStore } from "@/lib/store/cart-store";
import { findVariant, getProductTotalStock, getUniqueColors, getUniqueSizes, productStateId } from "@/lib/utils/catalog";
import { matchesAudience } from "@/lib/utils/audience";
import { formatNaira } from "@/lib/utils/currency";
import { productDiscount } from "@/lib/utils/discount";
import type { Product, ProductVariant } from "@/types/store";

const TABS = [
  { value: "all", label: "All Products", has: () => true },
  { value: "women", label: "Women", has: (p: Product) => matchesAudience(p, "women") },
  { value: "men", label: "Men", has: (p: Product) => matchesAudience(p, "men") },
  { value: "accessories", label: "Accessories", has: (p: Product) => p.category === "accessories" || p.category === "bags" },
] as const;

type TabValue = (typeof TABS)[number]["value"];

const buttonClass =
  "inline-flex h-9 w-full items-center justify-center rounded-md bg-[#55198B] px-1 text-xs font-semibold text-white transition hover:bg-[#431370] disabled:bg-[#ECE8E1] disabled:text-[#5D5952] sm:h-10 sm:text-sm";

/** The open tab is kept in the address, so it can be shared and survives going back from a product. */
export function ShopProducts({ products }: { products: Product[] }) {
  const requested = useSearchParams().get("tab");
  const tab = TABS.find((t) => t.value === requested)?.value ?? "all";
  return <ShopProductsView products={products} tab={tab} />;
}

/** Also used on its own as the first paint, before the address is known. */
export function ShopProductsView({ products, tab }: { products: Product[]; tab: TabValue }) {
  const [choosing, setChoosing] = useState<Product | null>(null);
  const shown = products.filter(TABS.find((t) => t.value === tab)!.has);

  function openTab(value: TabValue) {
    window.history.replaceState(null, "", value === "all" ? window.location.pathname : `?tab=${value}`);
  }

  return (
    <>
      <div className="sticky top-[var(--header-h,4rem)] z-30 border-b border-[#ECE8E1] bg-surface">
        <div role="group" aria-label="Show products" className="flex justify-between gap-2 overflow-x-auto px-4 sm:justify-start sm:gap-8 sm:px-6">
          {TABS.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={item.value === tab}
              onClick={() => openTab(item.value)}
              className={`h-11 shrink-0 border-b-2 text-xs font-semibold whitespace-nowrap transition sm:text-sm ${
                item.value === tab ? "border-[#55198B] text-[#111111]" : "border-transparent text-[#5D5952] hover:text-[#111111]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="px-4 py-14 text-center text-sm text-[#5D5952]">Nothing in this section yet.</p>
      ) : (
        <ul className="grid grid-cols-3 gap-x-2 gap-y-5 px-3 py-4 sm:gap-x-4 sm:gap-y-8 sm:px-6 md:grid-cols-4">
          {shown.map((product) => (
            <li key={product.id} className="flex min-w-0 flex-col">
              <ShopProduct product={product} onChoose={() => setChoosing(product)} />
            </li>
          ))}
        </ul>
      )}

      {choosing && <VariantSheet product={choosing} onClose={() => setChoosing(null)} />}
    </>
  );
}

function ShopProduct({ product, onChoose }: { product: Product; onChoose: () => void }) {
  const addToCart = useAddToCart(product);
  const available = product.variants.filter((v) => v.stock > 0);
  const price = formatNaira(product.priceKobo);
  const discount = productDiscount(product, product.priceKobo);

  return (
    <>
      <Link
        href={`/shop/product/${product.slug}`}
        aria-label={`View ${product.name}, ${price}`}
        className="relative block aspect-[3/4] overflow-hidden rounded-lg border border-[#ECE8E1] bg-[#F4F1EC]"
      >
        <ProductImage
          src={optimizedImageUrl(product.images[0]?.url || "/images/placeholder-product.svg", 600)}
          alt={product.images[0]?.alt || product.name}
          sizes="(max-width: 768px) 33vw, 220px"
          className="object-cover"
        />
      </Link>
      <p className="mt-2 flex flex-wrap items-baseline gap-x-1.5">
        <span className="text-sm font-bold text-[#111111]">{price}</span>
        {discount && <span className="text-[11px] text-[#9E9990] line-through">{formatNaira(discount.originalKobo)}</span>}
      </p>
      <div className="mt-auto pt-2">
        <button
          type="button"
          disabled={getProductTotalStock(product) <= 0}
          // With one choice left there is nothing to ask.
          onClick={() => (available.length === 1 ? addToCart(available[0]) : onChoose())}
          aria-label={`Add ${product.name} to cart`}
          className={buttonClass}
        >
          {available.length === 0 ? "Sold out" : "Add to Cart"}
        </button>
      </div>
    </>
  );
}

/** Adds one of a size and colour to the cart, which opens the cart. */
function useAddToCart(product: Product) {
  const addItem = useCartStore((s) => s.addItem);
  return (variant: ProductVariant) =>
    addItem({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      originState: productStateId(product),
      imageUrl: (product.images[variant.imageIndex ?? 0] ?? product.images[0])?.url || "/images/placeholder-product.svg",
      sku: variant.sku,
      size: variant.size,
      color: variant.color,
      colorHex: variant.colorHex,
      unitPriceKobo: variant.priceOverrideKobo ?? product.priceKobo,
      quantity: 1,
      maxStock: variant.stock,
    });
}

/** Asks for the colour and size before adding, when there is more than one. */
function VariantSheet({ product, onClose }: { product: Product; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const addToCart = useAddToCart(product);
  const first = product.variants.find((v) => v.stock > 0) ?? product.variants[0];
  const [color, setColor] = useState(first.color);
  const [size, setSize] = useState(first.size);
  const variant = findVariant(product.variants, size, color);
  const inStock = Boolean(variant && variant.stock > 0);

  // A native dialog keeps focus inside and closes on Escape.
  useEffect(() => dialog.current?.showModal(), []);

  function chooseColor(next: string) {
    setColor(next);
    // Keep the size if this colour has it, otherwise take the first size it does have.
    if (!findVariant(product.variants, size, next)?.stock) {
      const other = product.variants.find((v) => v.color === next && v.stock > 0);
      if (other) setSize(other.size);
    }
  }

  const chip = (active: boolean) =>
    `inline-flex h-10 items-center gap-2 rounded-lg border px-3.5 text-sm font-medium transition disabled:opacity-40 ${
      active ? "border-[#55198B] bg-[#F6EFFC] text-[#55198B] ring-1 ring-[#55198B]" : "border-[#DED9D0] text-[#111111]"
    }`;

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}
      aria-label={`Choose options for ${product.name}`}
      className="m-0 mt-auto max-h-[85svh] w-full max-w-none overflow-y-auto rounded-t-3xl bg-white p-0 text-[#111111] backdrop:bg-black/40 sm:m-auto sm:max-w-md sm:rounded-3xl"
    >
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-sans text-lg font-bold">{product.name}</h2>
            <p className="text-sm font-bold text-[#55198B]">{formatNaira(variant?.priceOverrideKobo ?? product.priceKobo)}</p>
          </div>
          <button type="button" onClick={() => dialog.current?.close()} aria-label="Close" className="shrink-0 rounded-full p-2 hover:bg-[#F4F1EC]">
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <p className="mt-4 text-sm font-bold">Colour</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {getUniqueColors(product.variants).map((swatch) => (
            <button key={swatch.color} type="button" aria-pressed={swatch.color === color} onClick={() => chooseColor(swatch.color)} className={chip(swatch.color === color)}>
              <span className="h-4 w-4 rounded-full border border-black/15" style={{ backgroundColor: swatch.colorHex }} />
              {swatch.color}
            </button>
          ))}
        </div>

        <p className="mt-4 text-sm font-bold">Size</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {getUniqueSizes(product.variants).map((option) => (
            <button
              key={option}
              type="button"
              disabled={!findVariant(product.variants, option, color)?.stock}
              aria-pressed={option === size}
              onClick={() => setSize(option)}
              className={chip(option === size)}
            >
              {option}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={!inStock}
          onClick={() => {
            if (!variant) return;
            // Closed first, so the cart is not hidden behind this dialog.
            dialog.current?.close();
            addToCart(variant);
          }}
          className={`${buttonClass} mt-6 !h-12 !text-sm`}
        >
          {inStock ? "Add to Cart" : "Out of stock"}
        </button>
      </div>
    </dialog>
  );
}
