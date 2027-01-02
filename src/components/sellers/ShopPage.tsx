import type { Metadata } from "next";
import Link from "next/link";
import { Pin, ShoppingBag } from "lucide-react";
import { getPublishedProducts } from "@/lib/data/products";
import type { PublicShop } from "@/lib/sellers/shops";
import { ShopHeader } from "@/components/sellers/ShopHeader";
import { PinnedRow } from "@/components/sellers/PinnedRow";
import { ShopProducts, ShopProductsView } from "@/components/sellers/ShopProducts";
import { getShopLive } from "@/lib/follows/follows";
import { filterAndSortProducts } from "@/lib/utils/catalog";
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

/** One seller's shop: their banner, name and followers, then their products. */
export async function SellerShopPage({ shop }: { shop: PublicShop }) {
  const [published, live] = await Promise.all([
    getPublishedProducts(),
    // The shop still opens if these cannot be read.
    getShopLive(shop.id).catch(() => ({ followerCount: 0, banner: "default" as const, pinnedProductIds: [] as string[] })),
  ]);
  const products = filterAndSortProducts(
    published.filter((product) => product.sellerId === shop.id),
    { sort: "featured" },
  );
  // Only what buyers can see now, in the order the seller pinned them.
  const pinned = live.pinnedProductIds.flatMap((id) => products.find((product) => product.id === id) ?? []);

  return (
    <main className="bg-surface">
      {/* One phone-width column that widens a little on bigger screens. */}
      <div className="mx-auto max-w-3xl pb-12 sm:pt-4">
        <ShopHeader shop={shop} itemCount={products.length} followerCount={live.followerCount} banner={live.banner} />

        {pinned.length > 0 && (
          <section aria-labelledby="pinned-title" className="border-t border-[#ECE8E1] bg-[#F6EFFC] px-3 py-4 sm:rounded-3xl sm:px-4">
            <h2 id="pinned-title" className="mb-3 flex items-center gap-2 font-sans text-lg font-extrabold tracking-tight text-[#111111]">
              <Pin className="h-4 w-4 fill-[#55198B] text-[#55198B]" aria-hidden />
              Pinned
            </h2>
            <PinnedRow products={pinned} />
          </section>
        )}

        {products.length === 0 ? (
          <div className="border-t border-[#ECE8E1] px-6 py-14 text-center">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#55198B] text-white">
              <ShoppingBag className="h-7 w-7" aria-hidden />
            </span>
            <h2 className="mt-5 font-sans text-xl font-bold text-[#111111]">Nothing here yet</h2>
            <p className="mt-1.5 text-sm text-[#5D5952]">Check back soon, or browse the whole store.</p>
            <Link
              href="/shop"
              className="mt-6 inline-flex h-12 items-center rounded-full bg-[#55198B] px-7 text-sm font-semibold text-white transition hover:bg-[#431370]"
            >
              Shop now
            </Link>
          </div>
        ) : (
          <Suspense fallback={<ShopProductsView products={products} tab="all" />}>
            <ShopProducts products={products} />
          </Suspense>
        )}
      </div>
    </main>
  );
}
