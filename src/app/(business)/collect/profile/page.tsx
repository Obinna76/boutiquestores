import type { Metadata } from "next";
import { PartnerProfilePage } from "@/components/partner/PartnerProfilePage";

export const metadata: Metadata = {
  title: "Your profile",
  description: "View and update your 9ja Boutique Stores partner details.",
};

export default function ProfilePage() {
  return <PartnerProfilePage role="collection" />;
}
