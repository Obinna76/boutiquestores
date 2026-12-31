import type { Metadata } from "next";
import { AdminOfficerDetail } from "@/components/admin/AdminOfficerDetail";

export const metadata: Metadata = {
  title: "Collection officer",
  description: "Collection officer profile and centre activity.",
};

export default async function AdminOfficerPage({ params }: { params: Promise<{ officerId: string }> }) {
  const { officerId } = await params;
  return <AdminOfficerDetail officerId={officerId} />;
}
