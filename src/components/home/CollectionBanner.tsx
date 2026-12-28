import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BannerSlides } from "@/components/home/BannerSlides";
import { DEFAULT_BANNER_IMAGES } from "@/lib/home-banner/schema";
import { readBannerImages } from "@/lib/home-banner/server";

/** The pictures are chosen on the admin Landing page tab. A failed read shows the defaults instead of breaking the page. */
export async function CollectionBanner() {
  const images = await readBannerImages().catch((error) => {
    console.error("[home-banner]", error);
    return DEFAULT_BANNER_IMAGES;
  });

  return (
    <section className="bg-surface py-6 sm:py-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <div className="grid items-stretch overflow-hidden rounded-3xl bg-[#FBE9BE] lg:grid-cols-2">
          <div className="flex flex-col items-start justify-center px-6 py-10 sm:px-12 lg:py-16">
            <h2 className="font-sans text-3xl leading-[1.1] font-extrabold tracking-tight text-balance text-[#3D2600] sm:text-4xl">
              Everyday pieces that move with you
            </h2>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#6B4300] sm:text-base">
              Easy to wear and easy to match, delivered to your door anywhere in Nigeria.
            </p>
            <Link
              href="/shop"
              className="group mt-6 inline-flex h-12 items-center gap-2 rounded-full bg-brand px-7 text-sm font-semibold text-white transition hover:bg-brand-hover"
            >
              Explore the collection
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
            </Link>
          </div>

          <BannerSlides images={images} />
        </div>
      </div>
    </section>
  );
}
