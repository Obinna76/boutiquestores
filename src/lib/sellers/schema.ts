import { z } from "zod";
import { isNigerianStateId } from "@/lib/constants/nigeria-states";
import { normalizeNigerianWhatsApp } from "@/lib/utils/whatsapp";
import { DISCOUNT_TAG_COLORS, type DiscountTagColorId } from "@/lib/utils/discount";
import { selfieSubmitSchema } from "@/lib/business/selfie-schema";

const shopFrontImageSchema = z.object({
  publicId: z.string().min(1),
  url: z.string().url(),
  alt: z.string().min(1),
});

/** Shape of the seller application form. Shared by the browser form and the API route. */
export const sellerApplicationSchema = z.object({
  businessName: z.string().trim().min(2, "Enter your business name.").max(120),
  sells: z.array(z.enum(["clothes", "footwear", "bags", "accessories"])).min(1, "Tick at least one thing you sell."),
  sellsFor: z.array(z.enum(["women", "men", "unisex"])).min(1, "Tick who your products are for."),
  businessAddress: z.string().trim().min(5, "Enter your business address.").max(300),
  phone: z
    .string()
    .trim()
    .refine((value) => normalizeNigerianWhatsApp(value) !== null, "Enter a valid Nigerian phone number, e.g. 08012345678."),
  state: z.string().refine(isNigerianStateId, "Choose the state your business is in."),
  whatsappNumber: z
    .string()
    .trim()
    .refine((value) => normalizeNigerianWhatsApp(value) !== null, "Enter a valid Nigerian WhatsApp number, e.g. 08012345678."),
  bankCode: z.string().trim().min(1, "Choose your bank."),
  bankName: z.string().trim().min(1).max(120),
  accountNumber: z
    .string()
    .trim()
    .regex(/^\d{10}$/, "Account number must be exactly 10 digits."),
  shopFrontImage: shopFrontImageSchema,
  selfie: selfieSubmitSchema,
  agreementAccepted: z.literal(true, {
    message: "Please read and tick that you agree to the Seller Agreement.",
  }),
});

export type SellerApplicationInput = z.infer<typeof sellerApplicationSchema>;

/** A seller changes what they sell and who for. */
export const sellerRangeSchema = sellerApplicationSchema.pick({ sells: true, sellsFor: true });
export type SellerRangeInput = z.infer<typeof sellerRangeSchema>;

/** Fields a seller may edit on their own profile. Bank, state and approval are not editable here. */
export const sellerProfileSchema = sellerApplicationSchema
  .pick({
    businessName: true,
    businessAddress: true,
    phone: true,
    whatsappNumber: true,
  })
  .extend({ shopFrontImage: shopFrontImageSchema.optional() });

export type SellerProfileInput = z.infer<typeof sellerProfileSchema>;

/** A seller changes only the shop-front photo shown on the landing page. */
export const sellerShopPhotoSchema = z.object({ shopFrontImage: shopFrontImageSchema });
export type SellerShopPhotoInput = z.infer<typeof sellerShopPhotoSchema>;

/** A seller chooses what shows behind their name on their shop page. */
export const sellerShopBannerSchema = z.object({ shopBanner: z.enum(["default", "photo"]) });
export type SellerShopBannerInput = z.infer<typeof sellerShopBannerSchema>;

export const MAX_PINNED = 6;
export const sellerPinsSchema = z.object({
  pinnedProductIds: z
    .array(z.string().min(1).max(120))
    .max(MAX_PINNED, `You can pin up to ${MAX_PINNED} products.`)
    .refine((ids) => new Set(ids).size === ids.length, "A product is pinned twice."),
});
export type SellerPinsInput = z.infer<typeof sellerPinsSchema>;

export const discountTagColorSchema = z.custom<DiscountTagColorId>(
  (value) => DISCOUNT_TAG_COLORS.some((c) => c.id === value),
  "Choose a tag colour.",
);

/** A seller's discount settings. `applyToAll` only matters when switching on or changing the default. */
export const sellerDiscountSchema = z.object({
  enabled: z.boolean(),
  percent: z.number().int().min(1, "Discount must be at least 1%.").max(90, "Discount can be at most 90%."),
  tagColor: discountTagColorSchema,
  applyToAll: z.boolean().optional(),
});
export type SellerDiscountInput = z.infer<typeof sellerDiscountSchema>;
