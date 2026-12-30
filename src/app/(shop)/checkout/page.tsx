import type { Metadata } from "next";
import { STORE_INFO } from "@/lib/constants/store";
import { getPublishedProducts } from "@/lib/data/products";
import { productStateId } from "@/lib/utils/catalog";
import { CheckoutClient } from "@/components/checkout/CheckoutClient";

export const metadata: Metadata = {
  title: "Checkout",
  description: `Complete your ${STORE_INFO.name} order with Paystack or Bank Transfer, with delivery to your state.`,
};

export default async function CheckoutPage() {
  // A bag can be older than a product's location, so the delivery fee uses the current one.
  const products = await getPublishedProducts();
  const originStates = Object.fromEntries(products.map((p) => [p.id, productStateId(p)]));
  return <CheckoutClient originStates={originStates} />;
}
