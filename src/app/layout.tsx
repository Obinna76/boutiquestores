import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { STORE_INFO } from "@/lib/constants/store";
import { SITE_URL } from "@/lib/constants/site";
import { SiteAnalytics } from "@/components/layout/SiteAnalytics";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  weight: ["500", "600", "700", "800"],
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${STORE_INFO.name} | Fashion, Shoes, Bags & Accessories across Nigeria`,
    template: `%s | ${STORE_INFO.name}`,
  },
  description: STORE_INFO.description,
  applicationName: "9ja Bshops",
  appleWebApp: { capable: true, title: "9ja Bshops", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" },
  openGraph: {
    type: "website",
    locale: "en_NG",
    url: SITE_URL,
    siteName: STORE_INFO.name,
    title: `${STORE_INFO.name} — Nigerian Fashion Boutique`,
    description: STORE_INFO.description,
    images: [
      {
        url: "/images/share-boutique-stores.jpg",
        width: 1200,
        height: 630,
        alt: `${STORE_INFO.name} logo`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${STORE_INFO.name} — Nigerian Fashion Boutique`,
    description: STORE_INFO.description,
    images: ["/images/share-boutique-stores.jpg"],
  },
};

/** Only what every page needs. The shop, business and admin areas each bring their own frame. */
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${plusJakarta.variable} ${inter.variable}`}
    >
      <body className="min-h-screen bg-surface text-ink antialiased">
        {children}
        <SiteAnalytics />
      </body>
    </html>
  );
}
