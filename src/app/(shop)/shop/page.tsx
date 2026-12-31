import type { Metadata } from "next";
import { CATEGORIES, STORE_INFO } from "@/lib/constants/store";
import { isNigerianStateId } from "@/lib/constants/nigeria-states";
import { getPublishedProducts } from "@/lib/data/products";
import { categoryAudience, isShopAudience } from "@/lib/utils/audience";
import { parseProductType } from "@/lib/constants/product-types";
import type { CategorySlug } from "@/types/store";
import type { CatalogSortOption } from "@/lib/utils/catalog";
import { ShopCatalogClient, type ShopFilters } from "@/components/shop/ShopCatalogClient";
import { ShopsStrip } from "@/components/home/ShopsStrip";

export const revalidate = 1800;

export const metadata: Metadata = {
  title: "Shop All Styles",
  description: `Shop women's wear, men's wear, shoes, bags, and accessories from ${STORE_INFO.name} across Nigeria.`,
};

function isValidCategory(value: string | undefined): value is CategorySlug {
  return CATEGORIES.some((c) => c.slug === value);
}

function isValidSort(value: string | undefined): value is CatalogSortOption {
  return value === "featured" || value === "newest" || value === "price-asc" || value === "price-desc";
}

function single(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value !== "" ? value : undefined;
}

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const rawCategory = single(params.category);
  const rawState = single(params.state);
  const rawSort = single(params.sort);
  const rawAudience = single(params.for);
  const category = isValidCategory(rawCategory) ? rawCategory : "all";

  const filters: ShopFilters = {
    category,
    // Women's Wear and Men's Wear already say who they are for.
    audience: isShopAudience(rawAudience) && !categoryAudience(category) ? rawAudience : undefined,
    productType: parseProductType(single(params.type), category),
    stateId: rawState && isNigerianStateId(rawState) ? rawState : undefined,
    query: single(params.q) ?? "",
    size: single(params.size),
    color: single(params.color),
    inStockOnly: single(params.stock) === "1",
    sort: isValidSort(rawSort) ? rawSort : "featured",
  };

  const products = await getPublishedProducts();

  return (
    <>
      <ShopsStrip />
      <ShopCatalogClient products={products} filters={filters} />
    </>
  );
}
