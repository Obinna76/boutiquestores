import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { all, read, reset, seed } from "./fake-firebase";
import { countColors, keepFirstColors } from "@/lib/products/color-limit";
import { createSellerProduct, setSellerVariantStock, updateSellerProduct } from "@/lib/sellers/seller-products";

const NAMES = ["Red", "Blue", "Green", "Black", "White", "Pink", "Gold", "Grey"];
const variantsOf = (colors: string[]) =>
  ["M", "L"].flatMap((size) =>
    colors.map((color, i) => ({ sku: `${size}-${i}`, size, color, colorHex: "#123456", stock: i + 1 })),
  );
const product = (colors: string[]) => ({
  id: "prod-1",
  slug: "gown",
  name: "Gown",
  description: "Flowing cotton gown with long sleeves, for parties.",
  category: "womens-wear",
  priceKobo: 1_000_000,
  images: [{ publicId: "p", url: "https://res.cloudinary.com/x/ogobest/sellers/p.jpg", alt: "" }],
  variants: variantsOf(colors),
  tags: [],
});
beforeEach(() => {
  reset();
  seed("sellers", "seller1", { businessName: "Ada", state: "enugu" });
});

test("a seller can add 6 colours in several sizes, but not 7", async () => {
  await assert.rejects(createSellerProduct("seller1", product(NAMES.slice(0, 7))), /Choose up to 6 colours/);
  assert.deepEqual(all("products"), []);
  await createSellerProduct("seller1", product(NAMES.slice(0, 6)));
  assert.equal(read("products", "prod-1").variants.length, 12);
});

test("the same colour typed differently counts once", () => {
  assert.equal(countColors(["Red", "red ", "Blue"]), 2);
});

test("trimming keeps the first 6 colours exactly as they were", () => {
  const before = variantsOf(NAMES);
  const kept = keepFirstColors(before);
  assert.deepEqual(kept, before.filter((v) => !["Gold", "Grey"].includes(v.color)));
  assert.deepEqual(keepFirstColors(kept), kept);
});

test("an older product with 8 colours can change stock, and can be edited once cut to 6", async () => {
  seed("products", "prod-1", { ...product(NAMES), sellerId: "seller1" });
  await setSellerVariantStock("seller1", "prod-1", "M-0", 9);
  await assert.rejects(updateSellerProduct("seller1", "prod-1", product(NAMES)), /Choose up to 6 colours/);
  assert.equal(read("products", "prod-1").variants.length, 16);
  seed("products", "prod-1", { ...read("products", "prod-1"), variants: keepFirstColors(read("products", "prod-1").variants) });
  await setSellerVariantStock("seller1", "prod-1", "M-0", 4);
  await updateSellerProduct("seller1", "prod-1", product(NAMES.slice(0, 6)));
  assert.equal(read("products", "prod-1").variants.length, 12);
});
