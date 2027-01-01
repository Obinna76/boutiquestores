import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { read, reset, seed } from "./fake-firebase";
import { createSellerProduct, setSellerVariantStock, updateSellerProduct } from "@/lib/sellers/seller-products";
import { categorySearchText, isOnGoogle, productData, productPath, productSearchText, serializeStructuredData, shopSearchText, storeData } from "@/lib/seo/structured-data";
import { shopCategoryHref } from "@/lib/utils/audience";
import type { Product } from "@/types/store";

const variant = (over = {}) => ({ sku: "s1", size: "M", color: "Black", colorHex: "#000000", stock: 3, ...over });
const product = (over: Partial<Product> = {}) =>
  ({
    id: "prod-1", slug: "chinos-1", name: "Men's black chinos", description: "Soft cotton chinos, slim fit.", category: "mens-wear",
    priceKobo: 2_975_000, images: [{ publicId: "p", url: "https://res.cloudinary.com/x/ogobest/sellers/p.jpg", alt: "" }],
    variants: [variant()], tags: [], ...over,
  }) as Product;
const offers = (p: Product) => productData(p, "Ada").offers as Record<string, unknown>;

test("the price is in naira, not kobo, with the stock and the seller", () => {
  const offer = offers(product());
  assert.equal(offer.price, "29750.00");
  assert.equal(offer.priceCurrency, "NGN");
  assert.equal(offer.availability, "https://schema.org/InStock");
  assert.deepEqual(offer.seller, { "@type": "Organization", name: "Ada" });
});

test("a product with nothing left is out of stock", () => {
  assert.equal(offers(product({ variants: [variant({ stock: 0 })] })).availability, "https://schema.org/OutOfStock");
});

test("different size prices give a lowest and highest price", () => {
  const offer = offers(product({ variants: [variant(), variant({ sku: "s2", size: "XL", priceOverrideKobo: 3_500_000 })] }));
  assert.equal(offer["@type"], "AggregateOffer");
  assert.deepEqual([offer.lowPrice, offer.highPrice], ["29750.00", "35000.00"]);
});

test("a seller's text cannot break out of the script tag", () => {
  const name = "</script><script>alert(1)</script>";
  const text = serializeStructuredData(productData(product({ name }), name));
  assert.ok(!text.includes("<"));
  assert.equal(JSON.parse(text).name, name);
});

test("nothing claims ratings or reviews, and the filler description is left out", () => {
  const filler = product({ description: "Curated piece from 9ja Boutique Stores." });
  assert.ok(!/rating|review/i.test(JSON.stringify([productData(filler, "Ada"), storeData()])));
  assert.equal(productData(filler, "Ada").description, undefined);
  assert.ok(!productSearchText(filler, "Ada").description.includes("Curated"));
});

test("search text uses real details", () => {
  assert.equal(productSearchText(product(), "Ada").title, "Men's black chinos – Men's Wear");
  assert.equal(
    shopSearchText({ name: "Ada", location: "Enugu" }, [product(), product({ category: "bags" })]),
    "Shop men's wear and bags from Ada in Enugu. 2 items on 9ja Boutique Stores. Delivery to every state in Nigeria.",
  );
  assert.equal(shopSearchText({ name: "Ada", location: "" }, []), "Ada on 9ja Boutique Stores. Delivery to every state in Nigeria.");
  assert.equal(categorySearchText("bags")?.title, "Bags for Women and Men in Nigeria");
  assert.equal((productPath(product()).itemListElement as unknown[]).length, 3);
});

test("a whole category has one address, and narrower lists stay filters", () => {
  assert.equal(shopCategoryHref("bags"), "/shop/bags");
  assert.equal(shopCategoryHref("mens-wear", "men"), "/shop/mens-wear");
  assert.equal(shopCategoryHref("bags", "women"), "/shop?category=bags&for=women");
  assert.equal(shopCategoryHref("all", "men"), "/shop?for=men");
  assert.equal(shopCategoryHref("all"), "/shop");
});

beforeEach(() => {
  reset();
  seed("sellers", "seller1", { businessName: "Ada", state: "enugu" });
});

test("a new seller product needs a useful description, but an old one can still be edited", async () => {
  const input = (description: string) => {
    const { id, slug, name, category, priceKobo, images, variants, tags } = product();
    return { id, slug, name, category, priceKobo, images, variants, tags, description };
  };
  await assert.rejects(createSellerProduct("seller1", input("Nice trouser")), /at least 30 characters/);
  await assert.rejects(createSellerProduct("seller1", input("Curated piece from 9ja Boutique Stores.")), /at least 30 characters/);
  await createSellerProduct("seller1", input("Soft cotton chinos in black, slim fit."));
  seed("products", "prod-1", { ...input("Old"), sellerId: "seller1" });
  await updateSellerProduct("seller1", "prod-1", input("Old"));
  assert.equal((read("products", "prod-1") as Product).description, "Old");
});

test("a product is off Google until it is live and switched on", () => {
  assert.equal(isOnGoogle(product({ isPublished: true })), false);
  assert.equal(isOnGoogle(product({ isPublished: true, onGoogle: true })), true);
  assert.equal(isOnGoogle(product({ isPublished: false, onGoogle: true })), false);
});

test("a seller cannot put a product on Google, and an edit takes it off but a stock change does not", async () => {
  const stored = () => read("products", "prod-1") as Product;
  const { id, slug, name, category, priceKobo, images, variants, tags } = product();
  const input = { id, slug, name, category, priceKobo, images, variants, tags, description: "Soft cotton chinos in black, slim fit.", onGoogle: true };
  await createSellerProduct("seller1", input);
  assert.ok(!stored().onGoogle);

  seed("products", "prod-1", { ...stored(), isPublished: true, reviewStatus: "approved", onGoogle: true });
  await setSellerVariantStock("seller1", "prod-1", "s1", 9);
  assert.equal(stored().onGoogle, true);
  await updateSellerProduct("seller1", "prod-1", input);
  assert.ok(!stored().onGoogle);
});
