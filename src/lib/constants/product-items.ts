import type { CategorySlug, Product, ProductAudience, ProductType } from "@/types/store";

/** What the poster says they are selling. Clothes become Women's or Men's Wear. */
export type ItemGroup = "clothes" | "footwear" | "bags" | "accessories";

/** How an item is measured. */
export type SizeScale = "letters" | "dress" | "waist" | "shoe" | "bag" | "one";

export interface ProductItem {
  id: string;
  /** Shown on the button and used in the suggested product name. Empty for "Other". */
  name: string;
  group: ItemGroup;
  audiences: ProductAudience[];
  scale: SizeScale;
  productType?: ProductType;
}

export const ITEM_GROUPS: { id: ItemGroup; label: string }[] = [
  { id: "clothes", label: "Clothes" },
  { id: "footwear", label: "Footwear" },
  { id: "bags", label: "Bags" },
  { id: "accessories", label: "Accessories" },
];

const WOMEN: ProductAudience[] = ["women"];
const MEN: ProductAudience[] = ["men"];
const BOTH: ProductAudience[] = ["women", "men"];
const ANYONE: ProductAudience[] = ["women", "men", "unisex"];

function item(
  group: ItemGroup,
  id: string,
  name: string,
  scale: SizeScale,
  audiences: ProductAudience[],
  productType?: ProductType,
): ProductItem {
  return { id, name, group, scale, audiences, ...(productType ? { productType } : {}) };
}

export const PRODUCT_ITEMS: ProductItem[] = [
  item("clothes", "gown", "Gown", "dress", WOMEN),
  item("clothes", "dress", "Dress", "dress", WOMEN),
  item("clothes", "skirt", "Skirt", "dress", WOMEN),
  item("clothes", "top", "Top", "letters", WOMEN),
  item("clothes", "t-shirt", "T-shirt", "letters", BOTH),
  item("clothes", "shirt", "Shirt", "letters", BOTH),
  item("clothes", "polo", "Polo", "letters", BOTH),
  item("clothes", "trousers", "Trousers", "waist", BOTH),
  item("clothes", "jeans", "Jeans", "waist", BOTH),
  item("clothes", "shorts", "Shorts", "waist", BOTH),
  item("clothes", "two-piece", "Two-piece", "letters", BOTH),
  item("clothes", "suit", "Suit", "letters", BOTH),
  item("clothes", "jacket", "Jacket", "letters", BOTH),
  item("clothes", "hoodie", "Hoodie", "letters", BOTH),
  item("clothes", "native-wear", "Native wear", "letters", BOTH, "traditional"),
  item("clothes", "underwear", "Underwear", "letters", BOTH, "underwear"),
  item("clothes", "sleepwear", "Sleepwear", "letters", BOTH, "underwear"),
  item("clothes", "other-clothes", "", "letters", BOTH),

  item("footwear", "sneakers", "Sneakers", "shoe", ANYONE),
  item("footwear", "corporate-shoes", "Corporate shoes", "shoe", MEN),
  item("footwear", "heels", "Heels", "shoe", WOMEN),
  item("footwear", "flats", "Flats", "shoe", WOMEN),
  item("footwear", "loafers", "Loafers", "shoe", ANYONE),
  item("footwear", "sandals", "Sandals", "shoe", ANYONE),
  item("footwear", "slippers", "Slippers", "shoe", ANYONE),
  item("footwear", "boots", "Boots", "shoe", ANYONE),
  item("footwear", "other-footwear", "", "shoe", ANYONE),

  item("bags", "handbag", "Handbag", "bag", ANYONE),
  item("bags", "tote-bag", "Tote bag", "bag", ANYONE),
  item("bags", "crossbody-bag", "Crossbody bag", "bag", ANYONE),
  item("bags", "clutch", "Clutch", "bag", ANYONE),
  item("bags", "backpack", "Backpack", "bag", ANYONE),
  item("bags", "travel-bag", "Travel bag", "bag", ANYONE),
  item("bags", "wallet", "Wallet", "bag", ANYONE),
  item("bags", "other-bags", "", "bag", ANYONE),

  item("accessories", "watch", "Watch", "one", ANYONE, "watches"),
  item("accessories", "sunglasses", "Sunglasses", "one", ANYONE, "sunglasses"),
  item("accessories", "jewelry", "Jewelry", "one", ANYONE, "jewelry"),
  item("accessories", "cap", "Cap", "one", ANYONE, "caps-hats"),
  item("accessories", "hat", "Hat", "one", ANYONE, "caps-hats"),
  item("accessories", "belt", "Belt", "waist", ANYONE, "belts"),
  item("accessories", "scarf", "Scarf", "one", ANYONE),
  item("accessories", "other-accessories", "", "one", ANYONE),
];

export function findItem(id: string): ProductItem | undefined {
  return PRODUCT_ITEMS.find((i) => i.id === id);
}

/** The items on offer for a group. Before the audience is chosen, all of them. */
export function itemsFor(group: ItemGroup, audience: ProductAudience | ""): ProductItem[] {
  return PRODUCT_ITEMS.filter((i) => i.group === group && (!audience || i.audiences.includes(audience)));
}

/** Who can be picked for a group. Clothing is either women's or men's. */
export function audiencesFor(group: ItemGroup | ""): ProductAudience[] {
  return group === "clothes" ? BOTH : ANYONE;
}

/** The kinds a shop is asked about. A seller who has not said what they sell is offered all of them. */
export function groupsOffered(sells: ItemGroup[] | undefined): ItemGroup[] {
  const all = ITEM_GROUPS.map((g) => g.id);
  const picked = all.filter((id) => sells?.includes(id));
  return picked.length > 0 ? picked : all;
}

/** Who a shop's products can be for. Clothes are women's or men's, so a unisex-only shop is offered both. */
export function audiencesOffered(group: ItemGroup | "", sellsFor: ProductAudience[] | undefined): ProductAudience[] {
  const possible = audiencesFor(group);
  const picked = possible.filter((a) => sellsFor?.includes(a));
  return picked.length > 0 ? picked : possible;
}

export function groupOfCategory(category: CategorySlug): ItemGroup {
  if (category === "womens-wear" || category === "mens-wear") return "clothes";
  return category === "shoes" ? "footwear" : category;
}

/** The shop category, or "" while clothes still need women or men. */
export function categoryFor(group: ItemGroup | "", audience: ProductAudience | ""): CategorySlug | "" {
  if (!group) return "";
  if (group === "clothes") return audience === "women" ? "womens-wear" : audience === "men" ? "mens-wear" : "";
  return group === "footwear" ? "shoes" : group;
}

const numbers = (from: number, to: number, step = 1) =>
  Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => String(from + i * step));

const SHOE_SIZES: Record<ProductAudience, string[]> = {
  women: numbers(36, 43),
  men: numbers(39, 47),
  unisex: numbers(36, 47),
};

const SCALE_SIZES: Record<Exclude<SizeScale, "shoe">, string[]> = {
  letters: ["XS", "S", "M", "L", "XL", "XXL", "XXXL"],
  dress: numbers(6, 20, 2),
  waist: numbers(28, 44, 2),
  bag: ["One Size", "Small", "Medium", "Large"],
  one: ["One Size"],
};

export function sizesFor(picked: ProductItem, audience: ProductAudience | ""): string[] {
  return picked.scale === "shoe" ? SHOE_SIZES[audience || "unisex"] : SCALE_SIZES[picked.scale];
}

/** Sizes already ticked on the admin form when the item is chosen, so a bag or a watch needs no tap. */
export function defaultSizes(picked: ProductItem): string[] {
  return picked.scale === "one" || picked.scale === "bag" ? ["One Size"] : [];
}

/** True when a size for this item is a number, like a shoe size or a waist. */
export function isNumberSized(picked: ProductItem): boolean {
  return picked.scale === "shoe" || picked.scale === "waist" || picked.scale === "dress";
}

const OWNER: Record<ProductAudience, string> = { women: "Women's", men: "Men's", unisex: "Unisex" };

/** For example "Men's Black Trousers". Empty until there is an item to name. */
export function suggestName(audience: ProductAudience | "", color: string, picked: ProductItem | undefined): string {
  if (!picked?.name) return "";
  return [audience ? OWNER[audience] : "", color, picked.name].filter(Boolean).join(" ");
}

/** The item of a product posted earlier, read from its name, then its type. Otherwise "Other". */
export function itemFromProduct(
  product: Pick<Product, "category" | "name" | "productType">,
): ProductItem {
  const group = groupOfCategory(product.category);
  const inGroup = PRODUCT_ITEMS.filter((i) => i.group === group);
  const name = product.name.toLowerCase();
  // Longest first, so "T-shirt" is not read as "Shirt".
  const named = inGroup
    .filter((i) => i.name)
    .sort((a, b) => b.name.length - a.name.length)
    .find((i) => new RegExp(`(^|[^a-z])${i.name.toLowerCase()}($|[^a-z])`).test(name));
  if (named && (!product.productType || named.productType === product.productType)) return named;
  const typed = product.productType ? inGroup.find((i) => i.productType === product.productType) : undefined;
  return typed ?? inGroup.find((i) => !i.name)!;
}
