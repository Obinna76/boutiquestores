import type { Metadata } from "next";
import { WorkspaceLayout } from "@/components/partner/WorkspaceLayout";

/** Makes the collection workspace installable: its own manifest, icon and iPhone title. */
export const metadata: Metadata = {
  manifest: "/collect/manifest.webmanifest",
  icons: {
    apple: "/icons/app-icon-apple-180.png",
  },
  appleWebApp: {
    capable: true,
    title: "9ja Bshops Collection",
    statusBarStyle: "default",
  },
};

export default function CollectionAppLayout({ children }: { children: React.ReactNode }) {
  return <WorkspaceLayout>{children}</WorkspaceLayout>;
}
