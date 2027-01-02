import type { Metadata } from "next";
import { StoreSellerEntry } from "@/components/sellers/StoreSellerEntry";

export const metadata: Metadata = { title: "Opening your shop", robots: { index: false } };

export default function EnterShopPage() {
  return <StoreSellerEntry />;
}
