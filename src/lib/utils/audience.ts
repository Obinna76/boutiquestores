import { CATEGORIES } from "@/lib/constants/store";
import { productTypeName, typesForCategory } from "@/lib/constants/product-types";
import type { CategorySlug, Product, ProductAudience, ProductType } from "@/types/store";

/** The sides of the shop a buyer can filter by. Unisex products show in both. */
export type ShopAudience = Exclude<ProductAudience, "unisex">;

export const AUDIENCE_LABEL: Record<ProductAudience, string> = { women: "Women", men: "Men", unisex: "Unisex" };

export const AUDIENCE_OPTIONS: ProductAudience[] = ["women", "men", "unisex"];

export const SHOP_AUDIENCES: ShopAudience[] = ["women", "men"];

export function isShopAudience(value: string | null | undefined): value is ShopAudience {
  return value === "women" || value === "men";
}

/** Clothing categories already say who they are for. Shoes, bags and accessories do not. */
export function categoryAudience(category: CategorySlug | "all" | ""): ShopAudience | undefined {
  if (category === "womens-wear") return "women";
  if (category === "mens-wear") return "men";
  return undefined;
}

/** Who a product is for, or undefined when a shoe, bag or accessory has not been labelled yet. */
export function productAudience(product: Pick<Product, "category" | "audience">): ProductAudience | undefined {
  return categoryAudience(product.category) ?? product.audience;
}

export function matchesAudience(product: Product, audience: ShopAudience): boolean {
  const value = productAudience(product);
  return value === audience || value === "unisex";
}

/**
 * The shop address for a category, narrowed to women or men where the category covers both.
 * A whole category has its own page, /shop/bags, which is the one search engines list.
 */
export function shopCategoryHref(category: CategorySlug | "all", audience?: ShopAudience, type?: ProductType): string {
  const side = categoryAudience(category) ? undefined : audience;
  if (category !== "all" && !side && !type) return `/shop/${category}`;
  const params = new URLSearchParams();
  if (category !== "all") params.set("category", category);
  if (side) params.set("for", side);
  if (type) params.set("type", type);
  const query = params.toString();
  return query ? `/shop?${query}` : "/shop";
}

/** For example "Women's Shoes", "Men's Watches", "Men's Fashion" or "Bags". */
export function listingTitle(category: CategorySlug | "all", audience?: ShopAudience, type?: ProductType): string {
  const typeName = productTypeName(type);
  if (typeName) {
    const side = categoryAudience(category) ?? audience;
    return side ? `${AUDIENCE_LABEL[side]}'s ${typeName}` : typeName;
  }
  const name = CATEGORIES.find((c) => c.slug === category)?.name;
  if (!audience || categoryAudience(category)) return name ?? "All styles";
  return `${AUDIENCE_LABEL[audience]}'s ${name ?? "Fashion"}`;
}

export interface ShopMenuGroup {
  title: string;
  links: Array<{ label: string; href: string }>;
}

/** The women's and men's menu groups: every category on each side, with its clothing types. */
export const SHOP_MENU: ShopMenuGroup[] = SHOP_AUDIENCES.map((audience) => {
  const title = listingTitle("all", audience);
  const categories = CATEGORIES.filter((c) => (categoryAudience(c.slug) ?? audience) === audience);
  return {
    title,
    links: [
      ...categories.flatMap((c) =>
        categoryAudience(c.slug)
          ? [
              { label: "Clothing", href: shopCategoryHref(c.slug) },
              ...typesForCategory(c.slug).map((t) => ({ label: t.name, href: shopCategoryHref(c.slug, undefined, t.slug) })),
            ]
          : [{ label: c.name, href: shopCategoryHref(c.slug, audience) }],
      ),
      { label: `All ${title.toLowerCase()}`, href: shopCategoryHref("all", audience) },
    ],
  };
});

/** Watches, Sunglasses and Jewelry, each split into men's and women's. */
export const ACCESSORY_MENU: ShopMenuGroup[] = typesForCategory("accessories")
  .filter((t) => t.slug === "watches" || t.slug === "sunglasses" || t.slug === "jewelry")
  .map((t) => ({
    title: t.name,
    links: SHOP_AUDIENCES.map((audience) => ({
      label: listingTitle("accessories", audience, t.slug),
      href: shopCategoryHref("accessories", audience, t.slug),
    })),
  }));

/** Where a tab leads: a category and, where that category covers both sides, women or men. */
export interface AudienceTarget {
  category: CategorySlug | "all";
  audience: ShopAudience | undefined;
}

export interface AudienceTab extends AudienceTarget {
  value: ShopAudience | "all";
  label: string;
  count: number;
  href: string;
}

/**
 * The Women and Men tabs for a list, always both, plus Everyone where the category covers both sides.
 * On clothing they switch between Women's Wear and Men's Wear. Pass products of every category, with other filters applied.
 */
export function audienceTabs(
  products: Product[],
  category: CategorySlug | "all",
  hrefFor: (target: AudienceTarget) => string,
): AudienceTab[] {
  const isClothing = categoryAudience(category) !== undefined;
  const values: Array<ShopAudience | "all"> = isClothing ? SHOP_AUDIENCES : ["all", ...SHOP_AUDIENCES];

  return values.map((value) => {
    const target: AudienceTarget = isClothing
      ? { category: value === "women" ? "womens-wear" : "mens-wear", audience: undefined }
      : { category, audience: value === "all" ? undefined : value };
    const count = products.filter(
      (p) =>
        (target.category === "all" || p.category === target.category) &&
        (!target.audience || matchesAudience(p, target.audience)),
    ).length;
    return { ...target, value, label: value === "all" ? "Everyone" : AUDIENCE_LABEL[value], count, href: hrefFor(target) };
  });
}
