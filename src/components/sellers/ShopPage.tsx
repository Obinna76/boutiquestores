import type { Metadata } from "next";
import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { getPublishedProducts } from "@/lib/data/products";
import type { PublicShop } from "@/lib/sellers/shops";
import { SellerShopCatalog, SellerShopCatalogView } from "@/components/sellers/SellerShopCatalog";
import { SellerShopHero } from "@/components/sellers/SellerShopHero";
import { shopCardUrl } from "@/lib/sellers/share-card";
import { shopSearchText } from "@/lib/seo/structured-data";
import { STORE_INFO } from "@/lib/constants/store";
import { Suspense } from "react";

/** Metadata for one seller's shop page at /{shop-name}. */
export async function shopMetadata(shop: PublicShop): Promise<Metadata> {
  const products = (await getPublishedProducts()).filter((product) => product.sellerId === shop.id);
  const description = shopSearchText(shop, products);
  const image = { url: shopCardUrl(shop), width: 1200, height: 630, type: "image/jpeg", alt: `Shop ${shop.name} on ${STORE_INFO.name}` };
  return {
    title: shop.location ? `${shop.name}, ${shop.location}` : shop.name,
    description,
    alternates: { canonical: `/${shop.slug}` },
    openGraph: { type: "website", title: shop.name, description, images: [image] },
    twitter: { card: "summary_large_image", title: shop.name, description, images: [image.url] },
  };
}

/** One seller's shop: their photo and name, then their products with category filters. */
export async function SellerShopPage({ shop }: { shop: PublicShop }) {
  const products = (await getPublishedProducts()).filter((product) => product.sellerId === shop.id);

  return (
    <main className="bg-surface">
      <div className="mx-auto max-w-7xl px-4 pt-2 pb-12 sm:px-6 sm:pt-4 lg:px-10">
        <SellerShopHero shop={shop} products={products} />

        <div className="mt-8 sm:mt-10">
          {products.length === 0 ? (
            <div className="rounded-3xl border border-[#CBE9DD] bg-[#EFFAF5] px-6 py-14 text-center">
              <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-brand text-lime">
                <ShoppingBag className="h-7 w-7" aria-hidden />
              </span>
              <h2 className="mt-5 font-sans text-xl font-bold text-[#111111]">Nothing here yet</h2>
              <p className="mt-1.5 text-sm text-[#5D5952]">Check back soon, or browse the whole store.</p>
              <Link
                href="/shop"
                className="mt-6 inline-flex h-12 items-center rounded-full bg-brand px-7 text-sm font-semibold text-white transition hover:bg-brand-hover"
              >
                Shop now
              </Link>
            </div>
          ) : (
            <Suspense
              fallback={<SellerShopCatalogView products={products} shopImageUrl={shop.imageUrl} category="all" sort="featured" />}
            >
              <SellerShopCatalog products={products} shopImageUrl={shop.imageUrl} />
            </Suspense>
          )}
        </div>
      </div>
    </main>
  );
}
