import "server-only";
import { isStoreSeller } from "@/lib/sellers/store-seller";
import { z } from "zod";
import { getAdminDb } from "@/lib/firebase/admin";
import { categoryAudience, productAudience } from "@/lib/utils/audience";
import { PRODUCT_TYPE_SLUGS, typesForCategory } from "@/lib/constants/product-types";
import type { CategorySlug, Product, ProductLabels, ProductType } from "@/types/store";
import { getSellerById } from "@/lib/sellers/sellers";
import { MAX_PRODUCT_COLORS, countColors } from "@/lib/products/color-limit";
import { defaultDescription, realDescription } from "@/lib/products/description";
import { discountTagColorSchema } from "@/lib/sellers/schema";
import { discountedKobo, type DiscountTagColorId } from "@/lib/utils/discount";
import type { Seller } from "@/types/store";

const PRODUCTS = "products";
const SELLER_IMAGE_MARKER = "/ogobest/sellers/";
/** Photos the admin uploaded for the store's products before it had a seller account. */
const STORE_IMAGE_MARKER = "/ogobest/products/";

const ONE_PICTURE = "A product has one picture. Refresh the page and add your photos again.";

export class SellerProductError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

const imageSchema = z.object({
  publicId: z.string().min(1).max(200),
  url: z.string().url(),
  alt: z.string().max(200),
  width: z.number().int().optional(),
  height: z.number().int().optional(),
});

const variantSchema = z.object({
  sku: z.string().min(1).max(80),
  size: z.string().min(1).max(40),
  color: z.string().min(1).max(40),
  colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Choose a valid colour."),
  stock: z.number().int().min(0).max(100000),
  imageIndex: z.number().int().min(0).max(5).optional(),
  priceOverrideKobo: z.number().int().min(50000).optional(),
});

/** Product fields a seller may set. Featured, likes and publishing are never set by sellers. */
export const sellerProductSchema = z.object({
  id: z.string().min(1).max(120),
  slug: z.string().min(1).max(160),
  name: z.string().trim().min(2, "Enter a product name.").max(120),
  description: z.string().trim().max(3000),
  category: z.enum(["womens-wear", "mens-wear", "shoes", "bags", "accessories"]),
  audience: z.enum(["women", "men", "unisex"]).optional(),
  productType: z.enum(PRODUCT_TYPE_SLUGS).optional(),
  /** The normal price, before any discount. The server works out the sale price. */
  priceKobo: z.number().int().min(50000, "Price must be at least ₦500."),
  /** "default" follows the seller's discount settings; "custom" uses the percent here; "none" has no discount. */
  discountMode: z.enum(["default", "custom", "none"]).optional(),
  discountPercent: z.number().int().min(1, "Discount must be at least 1%.").max(90, "Discount can be at most 90%.").optional(),
  discountTagColor: discountTagColorSchema.optional(),
  images: z.array(imageSchema).min(1, "Upload at least one product photo.").max(6),
  variants: z
    .array(variantSchema)
    .min(1, "Add at least one size and colour.")
    .max(200)
    .refine((list) => countColors(list.map((v) => v.color)) <= MAX_PRODUCT_COLORS, `Choose up to ${MAX_PRODUCT_COLORS} colours.`),
  tags: z.array(z.string().max(40)).max(20),
});

export type SellerProductInput = z.infer<typeof sellerProductSchema>;

function requireDb() {
  const db = getAdminDb();
  if (!db) throw new SellerProductError("Firebase is not configured.", 503);
  return db;
}

function checkUniqueSkus(variants: SellerProductInput["variants"]) {
  const skus = new Set<string>();
  for (const v of variants) {
    if (skus.has(v.sku)) throw new SellerProductError("Two variants share the same SKU.", 400);
    skus.add(v.sku);
  }
}

function typeFits(type: ProductType | undefined, category: CategorySlug): boolean {
  return !type || typesForCategory(category).some((t) => t.slug === type);
}

function parseInput(input: unknown, sellerId: string): SellerProductInput {
  const parsed = sellerProductSchema.safeParse(input);
  if (!parsed.success) {
    throw new SellerProductError(parsed.error.issues[0]?.message ?? "Check the product and try again.", 400);
  }
  const allowed = isStoreSeller(sellerId) ? [SELLER_IMAGE_MARKER, STORE_IMAGE_MARKER] : [SELLER_IMAGE_MARKER];
  if (parsed.data.images.some((image) => !allowed.some((marker) => image.url.includes(marker)))) {
    throw new SellerProductError("Upload product photos from the form.", 400);
  }
  checkUniqueSkus(parsed.data.variants);
  const audience = productAudience(parsed.data);
  if (!audience) throw new SellerProductError("Choose who this product is for: women, men or unisex.", 400);
  if (!typeFits(parsed.data.productType, parsed.data.category)) {
    throw new SellerProductError("This product type does not belong to the category you chose.", 400);
  }
  return { ...parsed.data, audience };
}

type DiscountFields = Partial<Pick<Product, "priceKobo" | "compareAtPriceKobo" | "discountMode" | "discountPercent" | "discountTagColor">> & {
  variants?: SellerProductInput["variants"];
};

/**
 * Works out the stored prices and discount fields from the seller's current settings.
 * The browser's view of the discount is never trusted.
 */
function resolveDiscount(data: SellerProductInput, seller: Seller | null): { discounted: boolean; fields: DiscountFields } {
  const setting = seller?.discount;
  const mode = data.discountMode ?? "default";
  if (!setting?.enabled || mode === "none") {
    return {
      discounted: false,
      fields: { priceKobo: data.priceKobo, ...(mode === "none" ? { discountMode: "none" as const } : {}) },
    };
  }

  let percent: number;
  let color: DiscountTagColorId;
  let storedMode: "default" | "custom";
  if (mode === "custom") {
    if (!data.discountPercent) throw new SellerProductError("Choose a discount percent or pick no discount.", 400);
    percent = data.discountPercent;
    color = data.discountTagColor ?? setting.tagColor;
    storedMode = "custom";
  } else {
    percent = setting.percent;
    color = setting.tagColor;
    storedMode = "default";
  }

  const salePrice = discountedKobo(data.priceKobo, percent);
  if (salePrice < 50000) throw new SellerProductError("With this discount the price would be under ₦500.", 400);

  return {
    discounted: true,
    fields: {
      priceKobo: salePrice,
      compareAtPriceKobo: data.priceKobo,
      discountMode: storedMode,
      discountPercent: percent,
      discountTagColor: color,
      // Size and colour prices are not discounted separately, so one discount covers them all.
      variants: data.variants.map((v) => {
        const variant = { ...v };
        delete variant.priceOverrideKobo;
        return variant;
      }),
    },
  };
}

/** Removes undefined values, which Firestore refuses to store. */
function withoutUndefined<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T;
}

/** Products a seller has posted, newest first. */
export async function listSellerProducts(sellerId: string): Promise<Product[]> {
  const snapshot = await requireDb().collection(PRODUCTS).where("sellerId", "==", sellerId).get();
  return snapshot.docs
    .map((doc) => ({ ...(doc.data() as Omit<Product, "id">), id: doc.id }) as Product)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** New seller products start hidden and waiting for admin review. The store's own go straight into its shop. */
export async function createSellerProduct(sellerId: string, input: unknown): Promise<Product> {
  const data = parseInput(input, sellerId);
  if (!data.id.startsWith("prod-")) throw new SellerProductError("Invalid product ID.", 400);
  // The form joins several photos into one before uploading, to save storage.
  if (data.images.length > 1) throw new SellerProductError(ONE_PICTURE, 400);
  const seller = await getSellerById(sellerId);
  const now = new Date().toISOString();
  const base: SellerProductInput = { ...data };
  delete base.discountMode;
  delete base.discountPercent;
  delete base.discountTagColor;
  const pricing = resolveDiscount(data, seller);
  const product: Product = withoutUndefined({
    ...base,
    ...pricing.fields,
    description: realDescription(data.description) || defaultDescription(seller?.businessName || "9ja Boutique Stores"),
    sellerId,
    // Products are sold from the seller's state, so the shop filter can use it.
    ...(seller?.state ? { state: seller.state } : {}),
    featured: false,
    isNewArrival: true,
    isPublished: isStoreSeller(sellerId),
    reviewStatus: isStoreSeller(sellerId) ? "approved" : "pending",
    likeBoost: 0,
    createdAt: now,
    updatedAt: now,
  }) as Product;
  try {
    await requireDb().collection(PRODUCTS).doc(data.id).create(product);
  } catch {
    throw new SellerProductError("This product already exists.", 409);
  }
  return product;
}

/** Editing sends the product back to review, so it is hidden until an admin approves it again. */
export async function updateSellerProduct(sellerId: string, productId: string, input: unknown): Promise<Product> {
  const data = parseInput(input, sellerId);
  if (data.id !== productId) throw new SellerProductError("Product ID does not match.", 400);

  const ref = requireDb().collection(PRODUCTS).doc(productId);
  const snapshot = await ref.get();
  const existing = snapshot.exists ? ({ ...(snapshot.data() as Omit<Product, "id">), id: productId } as Product) : null;
  if (!existing || existing.sellerId !== sellerId) throw new SellerProductError("Product not found.", 404);
  // A product saved earlier with several photos may keep them, but never gain more.
  if (data.images.length > Math.max(1, existing.images.length)) throw new SellerProductError(ONE_PICTURE, 400);

  // The location always follows the seller's profile.
  const seller = await getSellerById(sellerId);
  const sellerState = seller?.state;
  // Drop the old discount fields; the new ones come from `resolveDiscount`.
  const rest: Product = { ...existing };
  // A changed product is checked again before search engines may list it.
  delete rest.onGoogle;
  delete rest.compareAtPriceKobo;
  delete rest.discountMode;
  delete rest.discountPercent;
  delete rest.discountTagColor;
  const base: SellerProductInput = { ...data };
  delete base.discountMode;
  delete base.discountPercent;
  delete base.discountTagColor;
  const pricing = resolveDiscount(data, seller);
  const product: Product = withoutUndefined({
    ...rest,
    ...base,
    ...pricing.fields,
    ...(sellerState ? { state: sellerState } : {}),
    productType: data.productType,
    // The store does not review its own changes, and a product it hid stays hidden.
    isPublished: isStoreSeller(sellerId) ? existing.isPublished : false,
    reviewStatus: isStoreSeller(sellerId) ? "approved" : "pending",
    updatedAt: new Date().toISOString(),
  }) as Product;
  await ref.set(product);
  return product;
}

/** Sellers can hide their approved products, but cannot publish unapproved ones. */
export async function setSellerProductPublished(
  sellerId: string,
  productId: string,
  isPublished: boolean,
): Promise<Product> {
  const ref = requireDb().collection(PRODUCTS).doc(productId);
  const snapshot = await ref.get();
  const existing = snapshot.exists ? ({ ...(snapshot.data() as Omit<Product, "id">), id: productId } as Product) : null;
  if (!existing || existing.sellerId !== sellerId) throw new SellerProductError("Product not found.", 404);
  if (isPublished && existing.reviewStatus !== "approved") {
    throw new SellerProductError("This product must be approved by the store before it can be shown.", 409);
  }
  const updated = { ...existing, isPublished, updatedAt: new Date().toISOString() };
  await ref.update({ isPublished, updatedAt: updated.updatedAt });
  return updated;
}

/** Sets who a product is for or its type, without a new review. */
export async function setSellerProductLabels(
  sellerId: string,
  productId: string,
  labels: ProductLabels,
): Promise<Product> {
  const ref = requireDb().collection(PRODUCTS).doc(productId);
  const snapshot = await ref.get();
  const existing = snapshot.exists ? ({ ...(snapshot.data() as Omit<Product, "id">), id: productId } as Product) : null;
  if (!existing || existing.sellerId !== sellerId) throw new SellerProductError("Product not found.", 404);
  if (labels.audience && categoryAudience(existing.category)) {
    throw new SellerProductError("The category already says who this product is for.", 400);
  }
  if (!typeFits(labels.productType, existing.category)) {
    throw new SellerProductError("This product type does not belong to this product's category.", 400);
  }
  const update = { ...labels, updatedAt: new Date().toISOString() };
  await ref.update(update);
  return { ...existing, ...update };
}

/** Stock changes do not need a new review. */
export async function setSellerVariantStock(
  sellerId: string,
  productId: string,
  sku: string,
  stock: number,
): Promise<Product> {
  if (!Number.isInteger(stock) || stock < 0 || stock > 100000) {
    throw new SellerProductError("Stock must be a whole number from 0 up.", 400);
  }
  const ref = requireDb().collection(PRODUCTS).doc(productId);
  return requireDb().runTransaction(async (tx) => {
    const snapshot = await tx.get(ref);
    const existing = snapshot.exists ? ({ ...(snapshot.data() as Omit<Product, "id">), id: productId } as Product) : null;
    if (!existing || existing.sellerId !== sellerId) throw new SellerProductError("Product not found.", 404);
    if (!existing.variants.some((v) => v.sku === sku)) throw new SellerProductError("Variant not found.", 404);

    const variants = existing.variants.map((v) => (v.sku === sku ? { ...v, stock } : v));
    const updatedAt = new Date().toISOString();
    tx.update(ref, { variants, updatedAt });
    return { ...existing, variants, updatedAt };
  });
}
