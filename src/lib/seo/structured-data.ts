import { SITE_URL } from "@/lib/constants/site";
import { CATEGORIES, STORE_INFO } from "@/lib/constants/store";
import { realDescription } from "@/lib/products/description";
import { categoryAudience, listingTitle, productAudience, shopCategoryHref } from "@/lib/utils/audience";
import { formatNaira } from "@/lib/utils/currency";
import type { Product } from "@/types/store";

/** Labels search engines read, described at https://schema.org. They must match what the page shows. */
export type StructuredData = Record<string, unknown>;

/** Safe to place inside a script tag, even when a seller's text contains "</script>". */
export function serializeStructuredData(data: StructuredData): string {
  return JSON.stringify({ "@context": "https://schema.org", ...data }).replace(/</g, "\\u003c");
}

const absolute = (url: string) => new URL(url, SITE_URL).href;
const nairaAmount = (kobo: number) => (kobo / 100).toFixed(2);

function priceRange(product: Product): { low: number; high: number } {
  const sizes = product.variants.map((v) => v.priceOverrideKobo ?? product.priceKobo);
  const prices = sizes.length > 0 ? sizes : [product.priceKobo];
  return { low: Math.min(...prices), high: Math.max(...prices) };
}

/** True when search engines may list this product's page: it is live and an admin has switched it on. */
export function isOnGoogle(product: Pick<Product, "isPublished" | "onGoogle">): boolean {
  return product.isPublished && product.onGoogle === true;
}

/** A product with its price, stock and seller, so a search result can show them. */
export function productData(product: Product, sellerName: string): StructuredData {
  const { low, high } = priceRange(product);
  const url = absolute(`/shop/product/${product.slug}`);
  const images = product.images.map((image) => image.url).filter((image) => !image.includes("placeholder-product"));
  const description = realDescription(product.description);
  return {
    "@type": "Product",
    name: product.name,
    sku: product.id,
    url,
    ...(description ? { description } : {}),
    ...(images.length ? { image: images.map(absolute) } : {}),
    offers: {
      ...(low === high
        ? { "@type": "Offer", price: nairaAmount(low) }
        : { "@type": "AggregateOffer", lowPrice: nairaAmount(low), highPrice: nairaAmount(high), offerCount: product.variants.length }),
      priceCurrency: "NGN",
      availability: `https://schema.org/${product.variants.some((v) => v.stock > 0) ? "InStock" : "OutOfStock"}`,
      url,
      seller: { "@type": "Organization", name: sellerName },
    },
  };
}

/** The path to a product: Shop, its category, then the product. */
export function productPath(product: Product): StructuredData {
  const steps = [
    { name: "Shop", url: "/shop" },
    { name: listingTitle(product.category), url: shopCategoryHref(product.category) },
    { name: product.name, url: `/shop/product/${product.slug}` },
  ];
  return {
    "@type": "BreadcrumbList",
    itemListElement: steps.map((step, index) => ({ "@type": "ListItem", position: index + 1, name: step.name, item: absolute(step.url) })),
  };
}

/** The store itself. The other names help people who search for those find the same business. */
export function storeData(): StructuredData {
  return {
    "@type": "ClothingStore",
    "@id": `${SITE_URL}/#store`,
    name: STORE_INFO.name,
    alternateName: ["BoutiqueStores.ng", "9ja Bshops"],
    description: STORE_INFO.description,
    telephone: STORE_INFO.phoneDisplay,
    url: SITE_URL,
    logo: absolute("/images/boutique-stores-logo.webp"),
    image: absolute("/images/share/home-1200x630.jpg"),
    address: {
      "@type": "PostalAddress",
      streetAddress: STORE_INFO.address.street,
      addressLocality: STORE_INFO.address.city,
      addressRegion: STORE_INFO.address.state,
      addressCountry: "NG",
    },
    openingHoursSpecification: [
      { "@type": "OpeningHoursSpecification", dayOfWeek: STORE_INFO.hours.days, opens: STORE_INFO.hours.opens, closes: STORE_INFO.hours.closes },
    ],
  };
}

/** Cuts text at a word, for descriptions in search results. */
function clip(text: string, max: number): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length <= max ? flat : `${flat.slice(0, max).replace(/\s+\S*$/, "")}…`;
}

/** The title and description of a product in search results. */
export function productSearchText(product: Product, sellerName: string): { title: string; description: string } {
  const audience = productAudience(product);
  const kind = listingTitle(product.category, audience === "unisex" ? undefined : audience, product.productType);
  const { low, high } = priceRange(product);
  const price = low === high ? formatNaira(low) : `from ${formatNaira(low)}`;
  const details = clip(realDescription(product.description), 90);
  return {
    title: `${product.name} – ${kind}`,
    description: [`Buy ${product.name} (${price}) from ${sellerName}.`, details, "Delivery to every state in Nigeria."].filter(Boolean).join(" "),
  };
}

/** What a shop sells, where it is and how much it has, from its real products. */
export function shopSearchText(shop: { name: string; location: string }, products: Product[]): string {
  const sold = CATEGORIES.filter((c) => products.some((p) => p.category === c.slug)).map((c) => c.name.toLowerCase());
  const list = sold.length > 1 ? `${sold.slice(0, -1).join(", ")} and ${sold[sold.length - 1]}` : sold[0];
  const place = shop.location ? ` in ${shop.location}` : "";
  const delivery = "Delivery to every state in Nigeria.";
  if (!list) return `${shop.name}${place} on ${STORE_INFO.name}. ${delivery}`;
  return `Shop ${list} from ${shop.name}${place}. ${products.length} ${products.length === 1 ? "item" : "items"} on ${STORE_INFO.name}. ${delivery}`;
}

/** The title and description of a category page in search results. */
export function categorySearchText(slug: Product["category"]): { title: string; description: string } | null {
  const category = CATEGORIES.find((c) => c.slug === slug);
  if (!category) return null;
  const title = categoryAudience(slug) ? `${category.name} in Nigeria` : `${category.name} for Women and Men in Nigeria`;
  return { title, description: `Shop ${category.name.toLowerCase()} from boutiques across Nigeria. ${category.description} Delivery to every state.` };
}
