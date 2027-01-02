import type { Metadata } from "next";
import { SellerAddProduct } from "@/components/sellers/SellerAddProduct";

export const metadata: Metadata = { title: "Add product" };

export default function AddProductPage() {
  return <SellerAddProduct />;
}
