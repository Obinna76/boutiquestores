import type { Metadata } from "next";
import { SellerPage } from "@/components/sellers/SellerPage";

const TITLE = "Sell on 9ja Boutique Stores. Free to register";
const DESCRIPTION = "Register your shop free, post your products and share your own shop link. Buyers pay through a secure payment page across Nigeria.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/sell" },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: "/sell",
    images: [{ url: "/images/share/business-seller-1200x630.jpg", width: 1200, height: 630, type: "image/jpeg", alt: "Grow your clothing business online with 9ja Boutique Stores" }],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/images/share/business-seller-1200x630.jpg"] },
};

export default function SellPage() {
  return <SellerPage />;
}
