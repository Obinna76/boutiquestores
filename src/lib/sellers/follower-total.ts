import type { Seller } from "@/types/store";

/** The follower number people see: the admin's starting followers plus the customers who really follow. */
export function followerTotal(seller: Pick<Seller, "followerBoost" | "followerCount">): number {
  return (seller.followerBoost ?? 0) + (seller.followerCount ?? 0);
}
