import "server-only";
import { getAdminDb } from "@/lib/firebase/admin";
import { MAX_BANNER_IMAGES, homeBannerSchema } from "@/lib/home-banner/schema";

const BANNER_DOC_PATH = "storeSettings/homeBanner";

/**
 * The banner pictures saved from the admin dashboard. Entries that are not valid
 * (for example old /public paths) are skipped, so the rest still show.
 * Throws when Firestore cannot be read.
 */
export async function readBannerImages(): Promise<string[]> {
  const db = getAdminDb();
  if (!db) return [];
  const data = (await db.doc(BANNER_DOC_PATH).get()).data();
  const raw: unknown = data?.images;
  if (!Array.isArray(raw)) return [];

  const valid = raw.filter(
    (url): url is string => typeof url === "string" && homeBannerSchema.safeParse({ images: [url] }).success,
  );
  const unique = [...new Set(valid)].slice(0, MAX_BANNER_IMAGES);
  return unique;
}

export async function saveBannerImages(images: string[]): Promise<void> {
  const db = getAdminDb();
  if (!db) throw new Error("Firebase is not configured.");
  await db.doc(BANNER_DOC_PATH).set({ images, updatedAt: new Date().toISOString() });
}
