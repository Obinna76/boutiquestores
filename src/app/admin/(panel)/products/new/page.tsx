import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminAddProduct } from "@/components/admin/AdminAddProduct";
import { DashLoading } from "@/components/ui/motion";

export const metadata: Metadata = { title: "Add product" };

export default function AdminAddProductPage() {
  return (
    <Suspense fallback={<DashLoading label="Loading" />}>
      <AdminAddProduct />
    </Suspense>
  );
}
