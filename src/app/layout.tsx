import { Suspense } from "react";
import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { STORE_INFO } from "@/lib/constants/store";
import { SiteAnalytics } from "@/components/layout/SiteAnalytics";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { PartnerRedirect } from "@/components/partner/PartnerRedirect";
import { ShopsStrip } from "@/components/home/ShopsStrip";
import { CategoryStrip } from "@/components/home/CategoryStrip";
import { getPublishedProducts } from "@/lib/data/products";
import { getUniqueColors, getUniqueSizes } from "@/lib/utils/catalog";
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

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://ogobestboutique.com.ng";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${STORE_INFO.name} | Fashion, Shoes, Bags & Accessories across Nigeria`,
    template: `%s | ${STORE_INFO.name}`,
  },
  description: STORE_INFO.description,
  openGraph: {
    type: "website",
    locale: "en_NG",
    url: siteUrl,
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

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const products = await getPublishedProducts();
  const allVariants = products.flatMap((p) => p.variants);
  const sizes = getUniqueSizes(allVariants);
  const colors = getUniqueColors(allVariants);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ClothingStore",
    name: STORE_INFO.name,
    description: STORE_INFO.description,
    telephone: STORE_INFO.phoneDisplay,
    url: siteUrl,
    address: {
      "@type": "PostalAddress",
      streetAddress: STORE_INFO.address.street,
      addressLocality: STORE_INFO.address.city,
      addressRegion: STORE_INFO.address.state,
      postalCode: STORE_INFO.address.postalCode,
      addressCountry: "NG",
    },
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: STORE_INFO.hours.days,
        opens: STORE_INFO.hours.opens,
        closes: STORE_INFO.hours.closes,
      },
    ],
  };

  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${plusJakarta.variable} ${inter.variable}`}
    >
      <body className="min-h-screen bg-surface text-ink antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <PartnerRedirect />
        <StorefrontShell
          belowHeader={<ShopsStrip />}
          topStrip={
            <Suspense fallback={null}>
              <CategoryStrip sizes={sizes} colors={colors} />
            </Suspense>
          }
        >
          {children}
        </StorefrontShell>
        <SiteAnalytics />
      </body>
    </html>
  );
}
