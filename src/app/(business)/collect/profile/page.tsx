import type { Metadata } from "next";
import { WorkerAccount } from "@/components/partner/WorkerAccount";

export const metadata: Metadata = {
  title: "Your profile",
  description: "Your 9ja Boutique Stores collection officer account.",
};

export default function ProfilePage() {
  return <WorkerAccount role="collection" />;
}
