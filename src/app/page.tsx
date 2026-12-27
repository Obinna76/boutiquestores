import { NewArrivalsSection } from "@/components/home/NewArrivalsSection";
import { CollectionBanner } from "@/components/home/CollectionBanner";
import { TrustStrip } from "@/components/home/TrustStrip";
import { ShopPromoCard } from "@/components/shop/ShopPromoCard";

export const revalidate = 60;

export default async function HomePage() {
  return (
    <main>
      <section className="border-b border-[#ECE8E1] bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
          <ShopPromoCard className="mt-0" />
        </div>
      </section>
      <NewArrivalsSection />
      <CollectionBanner />
      <TrustStrip />
    </main>
  );
}
