import "server-only";
import { unstable_cache } from "next/cache";
import { getAdminDb } from "@/lib/firebase/admin";
import type { Product } from "@/types/store";

export const PRODUCTS_COLLECTION = "products";

/**
 * How long reads are cached before Firestore is hit again. Longer means fewer
 * reads (important on the free Spark plan) but product edits take this long to
 * appear on the storefront.
 */
const PRODUCTS_TTL_SECONDS = 1800;

async function fetchPublishedProducts(): Promise<Product[]> {
  const db = getAdminDb();
  if (!db) return [];

  const snapshot = await db
    .collection(PRODUCTS_COLLECTION)
    .where("isPublished", "==", true)
    .get();

  return snapshot.docs
    .map((doc) => ({ ...(doc.data() as Omit<Product, "id">), id: doc.id }) as Product)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * All published products, newest first. Reads from Firestore when Admin
 * credentials are configured; otherwise returns an empty list.
 * Cached so every page render does not re-read the whole collection
 * (Firestore free-tier read quota is easy to exhaust in dev).
 */
export const getPublishedProducts = unstable_cache(
  fetchPublishedProducts,
  ["published-products"],
  { revalidate: PRODUCTS_TTL_SECONDS },
);

async function fetchPublishedProductBySlug(
  slug: string,
): Promise<Product | undefined> {
  const db = getAdminDb();
  if (!db) return undefined;

  const snapshot = await db
    .collection(PRODUCTS_COLLECTION)
    .where("slug", "==", slug)
    .where("isPublished", "==", true)
    .limit(1)
    .get();

  const doc = snapshot.docs[0];
  if (!doc) return undefined;
  return { ...(doc.data() as Omit<Product, "id">), id: doc.id } as Product;
}

/**
 * One product, taken from the cached list so product pages cost no reads of their own. A build renders every
 * product page, and a read for each one can use up the daily quota and fail the deploy. Only a product missing
 * from the list, such as one published in the last few minutes, is read directly. That is cached per slug.
 */
export async function getPublishedProductBySlug(
  slug: string,
): Promise<Product | undefined> {
  const listed = (await getPublishedProducts()).find((product) => product.slug === slug);
  if (listed) return listed;

  return unstable_cache(
    () => fetchPublishedProductBySlug(slug),
    ["published-product", slug],
    { revalidate: PRODUCTS_TTL_SECONDS },
  )();
}
