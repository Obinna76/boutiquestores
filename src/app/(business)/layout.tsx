import type { ReactNode } from "react";
import { AccountInit } from "@/components/account/AccountInit";
import { SiteAnalytics } from "@/components/layout/SiteAnalytics";
import { BusinessLoginDialog } from "@/components/partner/BusinessLoginDialog";
import { ADMIN_IS_SEPARATE } from "@/lib/constants/admin-site";

/** The business area: sellers, riders and collection officers. Each page adds the business frame. */
export default function BusinessAreaLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <AccountInit refuseAdmins={ADMIN_IS_SEPARATE} />
      {children}
      <BusinessLoginDialog />
      <SiteAnalytics />
    </>
  );
}
