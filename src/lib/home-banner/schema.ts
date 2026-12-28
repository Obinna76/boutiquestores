import { z } from "zod";

export const MAX_BANNER_IMAGES = 6;

/** Shown until an admin saves their own pictures. Files in /public. */
export const DEFAULT_BANNER_IMAGES: string[] = ["/images/banner-outfit-1.webp", "/images/banner-outfit-2.webp"];

/** Pictures for the landing page collection banner, in the order they are shown. */
export const homeBannerSchema = z.object({
  images: z
    .array(
      z
        .string()
        .trim()
        .max(500)
        .refine(
          (url) => url.startsWith("https://res.cloudinary.com/") || DEFAULT_BANNER_IMAGES.includes(url),
          "Use pictures uploaded through this page.",
        ),
    )
    .min(1, "Add at least one picture.")
    .max(MAX_BANNER_IMAGES, `Use up to ${MAX_BANNER_IMAGES} pictures.`)
    .refine((urls) => new Set(urls).size === urls.length, "The same picture is in the list twice."),
});
