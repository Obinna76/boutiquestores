import type { Metadata } from "next";
import { AccountPage } from "@/components/account/AccountPage";

export const metadata: Metadata = {
  title: "My account",
  description: "Your 9ja Boutique Stores details, delivery state and account.",
};

export default function AccountRoute() {
  return <AccountPage />;
}
