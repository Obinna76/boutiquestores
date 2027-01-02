import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { reset, seed } from "./fake-firebase";
import { PRODUCT_ITEMS, audiencesOffered, categoryFor, findItem, groupsOffered, itemFromProduct, sizesFor, suggestName } from "@/lib/constants/product-items";
import { typesForCategory } from "@/lib/constants/product-types";
import { realDescription } from "@/lib/products/description";
import { createSellerProduct } from "@/lib/sellers/seller-products";
import { sellerRangeSchema } from "@/lib/sellers/schema";

beforeEach(() => reset());

test("shoes are sized in numbers that fit who they are for", () => {
  const sneakers = findItem("sneakers")!;
  assert.deepEqual(sizesFor(sneakers, "women"), ["36", "37", "38", "39", "40", "41", "42", "43"]);
  assert.equal(sizesFor(sneakers, "men")[0], "39");
  assert.equal(sizesFor(sneakers, "men").at(-1), "47");
  assert.ok(sizesFor(sneakers, "unisex").every((size) => /^\d+$/.test(size)));
});

test("trousers use waist sizes, gowns dress sizes, shirts letters", () => {
  assert.equal(sizesFor(findItem("trousers")!, "men")[0], "28");
  assert.equal(sizesFor(findItem("gown")!, "women")[0], "6");
  assert.ok(sizesFor(findItem("shirt")!, "men").includes("XXL"));
});

test("every item's product type belongs to its category", () => {
  for (const item of PRODUCT_ITEMS) {
    if (!item.productType) continue;
    for (const audience of item.audiences) {
      const category = categoryFor(item.group, audience);
      assert.ok(category && typesForCategory(category).some((t) => t.slug === item.productType), item.id);
    }
  }
});

test("the name is suggested from the choices", () => {
  assert.equal(suggestName("men", "Black", findItem("trousers")), "Men's Black Trousers");
  assert.equal(suggestName("women", "", findItem("gown")), "Women's Gown");
  assert.equal(suggestName("men", "Black", findItem("other-clothes")), "");
});

test("an older product's item is read from its name or type", () => {
  assert.equal(itemFromProduct({ category: "mens-wear", name: "Blue T-shirt" }).id, "t-shirt");
  assert.equal(itemFromProduct({ category: "mens-wear", name: "White Shirt" }).id, "shirt");
  assert.equal(itemFromProduct({ category: "accessories", name: "Gold piece", productType: "watches" }).id, "watch");
  assert.equal(itemFromProduct({ category: "shoes", name: "Lagos classic" }).id, "other-footwear");
});

test("a seller's product with no description gets one naming the shop, which Google ignores", async () => {
  seed("sellers", "seller-1", { businessName: "Ada Styles", status: "approved" });
  const product = await createSellerProduct("seller-1", {
    id: "prod-1",
    slug: "gown",
    name: "Gown",
    description: "",
    category: "womens-wear",
    priceKobo: 1_000_000,
    images: [{ publicId: "p", url: "https://res.cloudinary.com/x/ogobest/sellers/p.jpg", alt: "" }],
    variants: [{ sku: "a", size: "8", color: "Red", colorHex: "#123456", stock: 1 }],
    tags: ["womens-wear"],
  });
  assert.equal(product.description, "Curated piece from Ada Styles.");
  assert.equal(realDescription(product.description), "");
});

test("a shop is offered what it ticked, and everything when it has not answered", () => {
  assert.deepEqual(groupsOffered(["footwear"]), ["footwear"]);
  assert.deepEqual(groupsOffered(["bags", "clothes"]), ["clothes", "bags"]);
  assert.equal(groupsOffered(undefined).length, 4);
  assert.deepEqual(audiencesOffered("footwear", ["men"]), ["men"]);
  assert.deepEqual(audiencesOffered("bags", ["women", "unisex"]), ["women", "unisex"]);
  assert.deepEqual(audiencesOffered("bags", undefined), ["women", "men", "unisex"]);
  assert.deepEqual(audiencesOffered("clothes", ["unisex"]), ["women", "men"]);
  assert.deepEqual(audiencesOffered("clothes", ["women", "unisex"]), ["women"]);
});

test("registration needs at least one kind and one audience", () => {
  assert.equal(sellerRangeSchema.safeParse({ sells: [], sellsFor: ["men"] }).success, false);
  assert.equal(sellerRangeSchema.safeParse({ sells: ["bags"], sellsFor: [] }).success, false);
  assert.equal(sellerRangeSchema.safeParse({ sells: ["bags"], sellsFor: ["women", "men"] }).success, true);
});
