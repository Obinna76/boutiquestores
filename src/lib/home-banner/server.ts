import "server-only";
import { getAdminDb } from "@/lib/firebase/admin";
import { DEFAULT_BANNER_IMAGES, homeBannerSchema } from "@/lib/home-banner/schema";

const BANNER_DOC_PATH = "storeSettings/homeBanner";

/** The saved banner pictures, or the defaults when nothing valid is saved. Throws when Firestore cannot be read. */
export async function readBannerImages(): Promise<string[]> {
  const db = getAdminDb();
  if (!db) return DEFAULT_BANNER_IMAGES;
  const parsed = homeBannerSchema.safeParse((await db.doc(BANNER_DOC_PATH).get()).data());
  return parsed.success ? parsed.data.images : DEFAULT_BANNER_IMAGES;
}

export async function saveBannerImages(images: string[]): Promise<void> {
  const db = getAdminDb();
  if (!db) throw new Error("Firebase is not configured.");
  await db.doc(BANNER_DOC_PATH).set({ images, updatedAt: new Date().toISOString() });
}
