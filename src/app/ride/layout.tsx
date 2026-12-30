import type { Metadata } from "next";
import { WorkspaceLayout } from "@/components/partner/WorkspaceLayout";

/** Makes the rider workspace installable: its own manifest, icon and iPhone title. */
export const metadata: Metadata = {
  manifest: "/ride/manifest.webmanifest",
  icons: {
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    title: "9ja Boutique Stores Rider",
    statusBarStyle: "default",
  },
};

export default function RiderAppLayout({ children }: { children: React.ReactNode }) {
  return <WorkspaceLayout>{children}</WorkspaceLayout>;
}
