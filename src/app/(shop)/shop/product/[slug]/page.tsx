import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getPublishedProductBySlug,
  getPublishedProducts,
} from "@/lib/data/products";
import { productAudience } from "@/lib/utils/audience";
import { STORE_INFO } from "@/lib/constants/store";
import { realDescription } from "@/lib/products/description";
import { listApprovedShops } from "@/lib/sellers/shops";
import { isOnGoogle, productData, productPath, productSearchText } from "@/lib/seo/structured-data";
import { JsonLd } from "@/components/seo/JsonLd";
import { ProductDetailClient } from "@/components/shop/ProductDetailClient";
import type { Product } from "@/types/store";

export const revalidate = 1800;

export async function generateStaticParams() {
  const products = await getPublishedProducts();
  return products.map((product) => ({ slug: product.slug }));
}

/** The shop selling this product. The store's own products, and shops not listed yet, use the store's name. */
async function sellerNameOf(product: Product): Promise<string> {
  if (!product.sellerId) return STORE_INFO.name;
  const shops = await listApprovedShops().catch(() => []);
  return shops.find((shop) => shop.id === product.sellerId)?.name ?? STORE_INFO.name;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getPublishedProductBySlug(slug);
  if (!product) {
    return { title: "Product Not Found" };
  }
  const { title, description } = productSearchText(product, await sellerNameOf(product));
  return {
    title,
    description,
    alternates: { canonical: `/shop/product/${product.slug}` },
    // Shoppers can open every live product. Search engines list only the ones an admin has switched on.
    ...(isOnGoogle(product) ? {} : { robots: { index: false, follow: true } }),
    openGraph: {
      title: `${product.name} | ${STORE_INFO.name}`,
      description: realDescription(product.description) || description,
      images: product.images[0]?.url ? [product.images[0].url] : undefined,
    },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getPublishedProductBySlug(slug);
  if (!product) {
    notFound();
  }

  const allProducts = await getPublishedProducts();
  const sameCategory = allProducts.filter(
    (p) => p.id !== product.id && p.category === product.category,
  );
  const others = allProducts.filter(
    (p) => p.id !== product.id && p.category !== product.category,
  );
  // A women's shoe suggests other women's shoes first.
  const audience = productAudience(product);
  const relatedProducts = [
    ...sameCategory.filter((p) => productAudience(p) === audience),
    ...sameCategory.filter((p) => productAudience(p) !== audience),
    ...others,
  ].slice(0, 4);

  return (
    <>
      {isOnGoogle(product) && (
        <>
          <JsonLd data={productData(product, await sellerNameOf(product))} />
          <JsonLd data={productPath(product)} />
        </>
      )}
      <ProductDetailClient product={product} relatedProducts={relatedProducts} />
    </>
  );
}
