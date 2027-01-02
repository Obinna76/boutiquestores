import type { Metadata } from "next";
import { MyShop } from "@/components/sellers/MyShop";

export const metadata: Metadata = {
  title: "My shop",
  description: "See the goods in your shop, what they are worth and what has sold out.",
};

export default function MyShopPage() {
  return <MyShop />;
}
