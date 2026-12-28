import Link from "next/link";
import { ProductImage } from "@/components/shop/ProductImage";
import { DashMotion, Stagger, StaggerItem } from "@/components/ui/motion";
import { optimizedImageUrl } from "@/lib/cloudinary/image";
import { CATEGORIES } from "@/lib/constants/store";
import { getPublishedProducts } from "@/lib/data/products";

const TONES = [
  "bg-[#F9D7E2] text-[#5A1630]",
  "bg-[#DDEBFB] text-[#184F90]",
  "bg-[#FBE9BE] text-[#6B4300]",
  "bg-[#D9F2E7] text-[#0B5A40]",
  "bg-[#E6E0FA] text-[#46308F]",
];

/** One coloured tile per category, using the photo of a product in it. Empty categories are left out. */
export async function CategoryTiles() {
  const products = await getPublishedProducts();
  const tiles = CATEGORIES.flatMap((category, index) => {
    const image = products.find((p) => p.category === category.slug && p.images[0]?.url)?.images[0];
    return image ? [{ category, image, tone: TONES[index % TONES.length] }] : [];
  });
  if (tiles.length === 0) return null;

  return (
    <section aria-labelledby="category-tiles-heading">
      <h2 id="category-tiles-heading" className="font-sans text-xl font-extrabold tracking-tight text-[#111111] sm:text-2xl">
        Shop by category
      </h2>
      <DashMotion>
        <Stagger className="-mx-4 mt-4 flex gap-3 overflow-x-auto px-4 pt-1 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-5 sm:gap-4 sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
          {tiles.map(({ category, image, tone }) => (
            <StaggerItem key={category.slug} interactive className="w-[30%] shrink-0 sm:w-auto">
              <Link
                href={`/shop?category=${category.slug}`}
                className={`group flex h-full flex-col items-center gap-3 rounded-2xl p-3 text-center sm:p-4 ${tone}`}
              >
                <span className="relative block aspect-square w-full max-w-36 overflow-hidden rounded-full bg-white ring-4 ring-white/70">
                  <ProductImage
                    src={optimizedImageUrl(image.url, 400)}
                    alt=""
                    sizes="(max-width: 640px) 30vw, 144px"
                    className="object-cover transition-transform duration-500 group-hover:scale-110"
                  />
                </span>
                <span className="font-sans text-xs font-bold sm:text-base">{category.name}</span>
              </Link>
            </StaggerItem>
          ))}
        </Stagger>
      </DashMotion>
    </section>
  );
}
