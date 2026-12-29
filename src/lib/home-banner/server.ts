import "server-only";
import { unstable_cache } from "next/cache";
import { getAdminDb } from "@/lib/firebase/admin";
import { MAX_BANNER_IMAGES, homeBannerSchema } from "@/lib/home-banner/schema";

const BANNER_DOC_PATH = "storeSettings/homeBanner";

/** Cache tag cleared when an admin saves the banner, so the change shows at once. */
export const BANNER_CACHE_TAG = "home-banner";

/** How long the banner is cached between saves. Keeps the homepage from reading Firestore on every visit. */
const BANNER_TTL_SECONDS = 1800;

async function fetchBannerImages(): Promise<string[]> {
  const db = getAdminDb();
  if (!db) return [];
  const data = (await db.doc(BANNER_DOC_PATH).get()).data();
  const raw: unknown = data?.images;
  if (!Array.isArray(raw)) return [];

  const valid = raw.filter(
    (url): url is string => typeof url === "string" && homeBannerSchema.safeParse({ images: [url] }).success,
  );
  return [...new Set(valid)].slice(0, MAX_BANNER_IMAGES);
}

/**
 * The banner pictures saved from the admin dashboard. Entries that are not valid
 * (for example old /public paths) are skipped, so the rest still show.
 * Cached like the product and shop reads. Throws when Firestore cannot be read.
 */
export const readBannerImages = unstable_cache(fetchBannerImages, ["home-banner"], {
  revalidate: BANNER_TTL_SECONDS,
  tags: [BANNER_CACHE_TAG],
});

export async function saveBannerImages(images: string[]): Promise<void> {
  const db = getAdminDb();
  if (!db) throw new Error("Firebase is not configured.");
  await db.doc(BANNER_DOC_PATH).set({ images, updatedAt: new Date().toISOString() });
}
