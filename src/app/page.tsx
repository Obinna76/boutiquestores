import { CategoryTiles } from "@/components/home/CategoryTiles";
import { NewArrivalsSection } from "@/components/home/NewArrivalsSection";
import { CollectionBanner } from "@/components/home/CollectionBanner";
import { TrustStrip } from "@/components/home/TrustStrip";
import { STORE_INFO } from "@/lib/constants/store";
import { ShopPromoCard } from "@/components/shop/ShopPromoCard";

export const revalidate = 60;

export default async function HomePage() {
  return (
    <main className="bg-surface">
      {/* The page opens with the promo slides, so its main heading is for search engines and screen readers only. */}
      <h1 className="sr-only">{STORE_INFO.name}: clothes, shoes, bags and accessories across Nigeria</h1>
      <div className="mx-auto max-w-7xl space-y-6 px-4 pt-2 pb-4 sm:space-y-8 sm:px-6 sm:pt-4 lg:px-10">
        <ShopPromoCard className="mt-0" />
        <CategoryTiles />
      </div>
      <NewArrivalsSection />
      <CollectionBanner />
      <TrustStrip />
    </main>
  );
}
