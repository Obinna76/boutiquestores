import { Suspense, type ReactNode } from "react";
import { AccountInit } from "@/components/account/AccountInit";
import { CategoryStrip } from "@/components/home/CategoryStrip";
import { SiteAnalytics } from "@/components/layout/SiteAnalytics";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { JsonLd } from "@/components/seo/JsonLd";
import { PartnerRedirect } from "@/components/partner/PartnerRedirect";
import { ADMIN_IS_SEPARATE } from "@/lib/constants/admin-site";
import { getPublishedProducts } from "@/lib/data/products";
import { storeData } from "@/lib/seo/structured-data";
import { getUniqueColors, getUniqueSizes } from "@/lib/utils/catalog";

/** The customer area. It has no links to the business or admin areas. */
export default async function ShopLayout({ children }: { children: ReactNode }) {
  const products = await getPublishedProducts();
  const allVariants = products.flatMap((p) => p.variants);
  const sizes = getUniqueSizes(allVariants);
  const colors = getUniqueColors(allVariants);

  return (
    <>
      <JsonLd data={storeData()} />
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
