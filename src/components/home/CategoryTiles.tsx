import Link from "next/link";
import { ProductImage } from "@/components/shop/ProductImage";
import { DashMotion, Stagger, StaggerItem } from "@/components/ui/motion";
import { optimizedImageUrl } from "@/lib/cloudinary/image";
import { CATEGORY_TONES } from "@/lib/constants/category-tones";
import { CATEGORIES } from "@/lib/constants/store";
import { shopCategoryHref } from "@/lib/utils/audience";
import { getPublishedProducts } from "@/lib/data/products";

/** An "All items" tile, then one coloured tile per category with a photo of a product in it. Empty categories are left out. */
export async function CategoryTiles() {
  const products = await getPublishedProducts();
  const categoryTiles = CATEGORIES.flatMap((category) => {
    const image = products.find((p) => p.category === category.slug && p.images[0]?.url)?.images[0];
    const { card, text } = CATEGORY_TONES[category.slug];
    return image
      ? [{ key: category.slug, name: category.name, href: shopCategoryHref(category.slug), image, tone: `${card} ${text}` }]
      : [];
  });
  if (categoryTiles.length === 0) return null;

  // A photo no category tile uses, so the first two tiles do not look the same.
  const usedUrls = new Set(categoryTiles.map((tile) => tile.image.url));
  const allImage =
    products.find((p) => p.images[0]?.url && !usedUrls.has(p.images[0].url))?.images[0] ?? categoryTiles[0].image;
  const tiles = [
    { key: "all", name: "All items", href: "/shop", image: allImage, tone: "bg-brand text-white" },
    ...categoryTiles,
  ];

  return (
    <section id="categories" aria-labelledby="category-tiles-heading" className="scroll-mt-20">
      <h2 id="category-tiles-heading" className="font-sans text-xl font-extrabold tracking-tight text-[#111111] sm:text-2xl">
        Shop by category
      </h2>
      <DashMotion>
        <Stagger className="-mx-4 mt-4 flex gap-3 overflow-x-auto px-4 pt-1 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0 lg:grid-cols-6 [&::-webkit-scrollbar]:hidden">
          {tiles.map(({ key, name, href, image, tone }) => (
            <StaggerItem key={key} interactive className="w-[30%] shrink-0 sm:w-auto">
              <Link
                href={href}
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
                <span className="font-sans text-xs font-bold sm:text-base">{name}</span>
              </Link>
            </StaggerItem>
          ))}
        </Stagger>
      </DashMotion>
    </section>
  );
}
