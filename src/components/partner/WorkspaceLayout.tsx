"use client";

import type { ReactNode } from "react";
import { PartnerShell } from "@/components/partner/PartnerShell";
import { SelfieGate } from "@/components/business/SelfieGate";
import { useAccountStore } from "@/lib/store/account-store";

/**
 * Wraps a workspace (/sell, /ride, /collect) in its own header once the person is signed in.
 * Signed-out visitors get the page's landing content with the normal storefront around it.
 */
export function WorkspaceLayout({ children }: { children: ReactNode }) {
  const status = useAccountStore((s) => s.status);
  if (status !== "signed_in") return <>{children}</>;
  return (
    <PartnerShell>
      <SelfieGate>{children}</SelfieGate>
    </PartnerShell>
  );
}
