import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Store admin",
  description: "Staff only.",
  robots: { index: false, follow: false },
};

/** Shared by the sign-in page and the panel. The panel has its own layout, which checks access. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
