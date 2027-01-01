import type { Metadata } from "next";
import { HubRedirect } from "@/components/partner/HubRedirect";
import { BusinessHub } from "@/components/business/BusinessHub";
import { BUSINESS_IS_SEPARATE } from "@/lib/constants/business-site";

/** On its own address, the business home page is the front page. */
const HOME = BUSINESS_IS_SEPARATE ? "/" : "/business";
const DESCRIPTION = "No shop or website needed. Post your products, and we handle the payments, collection and delivery. Choose seller, rider or collection officer.";

export const metadata: Metadata = {
  title: "Business made easy",
  description: DESCRIPTION,
  alternates: { canonical: HOME },
  openGraph: {
    title: "Business made easy · 9ja Boutique Stores",
    description: DESCRIPTION,
    url: HOME,
    images: [{ url: "/images/share/business-seller-1200x630.jpg", width: 1200, height: 630, type: "image/jpeg", alt: "Grow your clothing business online with 9ja Boutique Stores" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Business made easy · 9ja Boutique Stores",
    description: DESCRIPTION,
    images: ["/images/share/business-seller-1200x630.jpg"],
  },
};

export default function BusinessPage() {
  return (
    <>
      <HubRedirect />
      <BusinessHub />
    </>
  );
}
