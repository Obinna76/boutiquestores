import type { CategorySlug, ProductType } from "@/types/store";

export interface ProductTypeInfo {
  slug: ProductType;
  name: string;
  /** The categories this type can be used in. */
  categories: CategorySlug[];
}

const CLOTHING: CategorySlug[] = ["womens-wear", "mens-wear"];

/** To add a type, add it here and to `ProductType`. The forms, filters and menu follow. */
export const PRODUCT_TYPES: ProductTypeInfo[] = [
  { slug: "watches", name: "Watches", categories: ["accessories"] },
  { slug: "sunglasses", name: "Sunglasses", categories: ["accessories"] },
  { slug: "jewelry", name: "Jewelry", categories: ["accessories"] },
  { slug: "caps-hats", name: "Caps & Hats", categories: ["accessories"] },
  { slug: "belts", name: "Belts", categories: ["accessories"] },
  { slug: "underwear", name: "Underwear & Sleepwear", categories: CLOTHING },
  { slug: "traditional", name: "Traditional Wear", categories: CLOTHING },
];

export const PRODUCT_TYPE_SLUGS = PRODUCT_TYPES.map((t) => t.slug) as [ProductType, ...ProductType[]];

export function typesForCategory(category: CategorySlug | "all" | ""): ProductTypeInfo[] {
  return PRODUCT_TYPES.filter((t) => t.categories.some((c) => c === category));
}

export function productTypeName(type: ProductType | undefined): string | undefined {
  return PRODUCT_TYPES.find((t) => t.slug === type)?.name;
}

/** The type named in a page address, or undefined when it does not belong to the category. */
export function parseProductType(value: string | null | undefined, category: CategorySlug | "all"): ProductType | undefined {
  return typesForCategory(category).find((t) => t.slug === value)?.slug;
}
