import type { Metadata } from "next";
import { SellerPage } from "@/components/sellers/SellerPage";

export const metadata: Metadata = {
  title: "Sell on 9ja Boutique Stores",
  description: "Register a business to sell your products on 9ja Boutique Stores.",
};

export default function SellPage() {
  return <SellerPage />;
}
