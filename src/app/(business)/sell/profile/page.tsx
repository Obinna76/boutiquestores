import type { Metadata } from "next";
import { SellerAccount } from "@/components/sellers/SellerAccount";

export const metadata: Metadata = {
  title: "Your profile",
  description: "Your 9ja Boutique Stores seller account.",
};

export default function SellerProfilePage() {
  return <SellerAccount />;
}
