import { Suspense, type ReactNode } from "react";
import { AccountInit } from "@/components/account/AccountInit";
import { CategoryStrip } from "@/components/home/CategoryStrip";
import { SiteAnalytics } from "@/components/layout/SiteAnalytics";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { PartnerRedirect } from "@/components/partner/PartnerRedirect";
import { ADMIN_IS_SEPARATE } from "@/lib/constants/admin-site";
import { SITE_URL } from "@/lib/constants/site";
import { STORE_INFO } from "@/lib/constants/store";
import { getPublishedProducts } from "@/lib/data/products";
import { getUniqueColors, getUniqueSizes } from "@/lib/utils/catalog";

/** The customer area. It has no links to the business or admin areas. */
export default async function ShopLayout({ children }: { children: ReactNode }) {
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
    url: SITE_URL,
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
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <AccountInit refuseAdmins={ADMIN_IS_SEPARATE} />
      <PartnerRedirect />
      <StorefrontShell
        topStrip={
          <Suspense fallback={null}>
            <CategoryStrip sizes={sizes} colors={colors} />
          </Suspense>
        }
      >
        {children}
      </StorefrontShell>
      <SiteAnalytics />
    </>
  );
}
