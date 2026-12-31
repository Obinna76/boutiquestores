import type { Metadata } from "next";
import { WorkspaceLayout } from "@/components/partner/WorkspaceLayout";

/** Makes the seller workspace installable: its own manifest, icon and iPhone title. */
export const metadata: Metadata = {
  manifest: "/sell/manifest.webmanifest",
  icons: {
    apple: "/icons/app-icon-apple-180.png",
  },
  appleWebApp: {
    capable: true,
    title: "9ja Bshops Seller",
    statusBarStyle: "default",
  },
};

export default function SellerAppLayout({ children }: { children: React.ReactNode }) {
  return <WorkspaceLayout>{children}</WorkspaceLayout>;
}
