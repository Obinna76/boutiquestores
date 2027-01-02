import "server-only";
import { getAdminDb } from "@/lib/firebase/admin";
import { followerTotal } from "@/lib/sellers/follower-total";
import { SELLERS_COLLECTION } from "@/lib/sellers/sellers";
import type { ShopBanner } from "@/types/store";

export class FollowError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export interface FollowResult {
  following: boolean;
  /** The number to show, starting followers included. */
  followerCount: number;
}

function requireDb() {
  const db = getAdminDb();
  if (!db) throw new FollowError("Firebase is not configured.", 503);
  return db;
}

const followRef = (uid: string, sellerId: string) => requireDb().collection("users").doc(uid).collection("follows").doc(sellerId);

/**
 * Follows or unfollows a shop and keeps the seller's real follower count in step, inside one transaction.
 * Repeating the same state changes nothing, so one customer can never count twice.
 */
export async function setShopFollow(uid: string, sellerId: string, following: boolean): Promise<FollowResult> {
  const db = requireDb();
  const sellerRef = db.collection(SELLERS_COLLECTION).doc(sellerId);
  const ref = followRef(uid, sellerId);

  return db.runTransaction(async (tx) => {
    const [sellerSnap, followSnap] = await Promise.all([tx.get(sellerRef), tx.get(ref)]);
    const seller = sellerSnap.data() as { status?: string; followerCount?: number; followerBoost?: number } | undefined;
    // A shop that is no longer approved can still be unfollowed.
    if (!seller || (following && seller.status !== "approved")) throw new FollowError("Shop not found.", 404);

    const count = seller.followerCount ?? 0;
    const boost = seller.followerBoost;
    if (followSnap.exists === following) return { following, followerCount: followerTotal(seller) };

    const followerCount = Math.max(0, count + (following ? 1 : -1));
    if (following) tx.set(ref, { sellerId, createdAt: new Date().toISOString() });
    else tx.delete(ref);
    tx.update(sellerRef, { followerCount });
    return { following, followerCount: followerTotal({ followerCount, followerBoost: boost }) };
  });
}

export async function isFollowingShop(uid: string, sellerId: string): Promise<boolean> {
  return (await followRef(uid, sellerId).get()).exists;
}

/** What a shop page needs that must not wait for the cached shop list, so a change shows at once. */
export async function getShopLive(sellerId: string): Promise<{ followerCount: number; banner: ShopBanner; pinnedProductIds: string[] }> {
  const data = (await requireDb().collection(SELLERS_COLLECTION).doc(sellerId).get()).data() ?? {};
  return {
    followerCount: followerTotal(data),
    banner: data.shopBanner === "photo" ? "photo" : "default",
    pinnedProductIds: Array.isArray(data.pinnedProductIds) ? data.pinnedProductIds : [],
  };
}
