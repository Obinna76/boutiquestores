import type { Metadata } from "next";
import { BusinessNotFoundPanel } from "@/components/business/BusinessNotFoundPanel";
import { PartnerShell } from "@/components/partner/PartnerShell";

export const metadata: Metadata = { title: "Page not found" };

/** This replaces the section's own layout, so it brings the business frame itself. */
export default function BusinessNotFound() {
  return (
    <PartnerShell>
      <BusinessNotFoundPanel />
    </PartnerShell>
  );
}
