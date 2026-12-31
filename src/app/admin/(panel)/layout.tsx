import type { ReactNode } from "react";
import { AdminFrame } from "@/components/admin/AdminShell";

export default function AdminPanelLayout({ children }: { children: ReactNode }) {
  return <AdminFrame>{children}</AdminFrame>;
}
