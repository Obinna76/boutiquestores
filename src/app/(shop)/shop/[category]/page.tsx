import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CATEGORIES } from "@/lib/constants/store";
import { getPublishedProducts } from "@/lib/data/products";
import { categorySearchText } from "@/lib/seo/structured-data";
import { shopCategoryHref } from "@/lib/utils/audience";
import { ShopsStrip } from "@/components/home/ShopsStrip";
import { ShopCatalogClient } from "@/components/shop/ShopCatalogClient";

export const revalidate = 1800;

export function generateStaticParams() {
  return CATEGORIES.map((cat) => ({ category: cat.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}): Promise<Metadata> {
  const { category } = await params;
  const match = CATEGORIES.find((c) => c.slug === category);
  if (!match) {
    return { title: "Category Not Found" };
  }
  return { ...categorySearchText(match.slug), alternates: { canonical: shopCategoryHref(match.slug) } };
}

export default async function CategoryShopPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;
  const match = CATEGORIES.find((c) => c.slug === category);
  if (!match) {
    notFound();
  }

  const products = await getPublishedProducts();

  return (
    <>
      <ShopsStrip />
      <ShopCatalogClient
        products={products}
        filters={{ category: match.slug, query: "", inStockOnly: false, sort: "featured" }}
      />
    </>
  );
}
