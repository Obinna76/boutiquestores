import type { Metadata } from "next";

/** Makes the seller workspace installable: its own manifest, icon and iPhone title. */
export const metadata: Metadata = {
  manifest: "/business/seller/manifest.webmanifest",
  icons: {
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    title: "9ja Boutique Stores Seller",
    statusBarStyle: "default",
  },
};

export default function SellerAppLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
