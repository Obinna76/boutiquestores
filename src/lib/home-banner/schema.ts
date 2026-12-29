import { z } from "zod";

export const MAX_BANNER_IMAGES = 6;

export const homeBannerSchema = z.object({
  images: z
    .array(
      z
        .string()
        .trim()
        .max(500)
        .refine(
          (url) => url.startsWith("https://res.cloudinary.com/"),
          "Use pictures uploaded through this page.",
        ),
    )
    .min(1, "Add at least one picture.")
    .max(MAX_BANNER_IMAGES, `Use up to ${MAX_BANNER_IMAGES} pictures.`)
    .refine((urls) => new Set(urls).size === urls.length, "The same picture is in the list twice."),
});
