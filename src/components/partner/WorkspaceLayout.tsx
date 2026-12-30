"use client";

import { Suspense, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { PartnerShell } from "@/components/partner/PartnerShell";
import { SelfieGate } from "@/components/business/SelfieGate";
import { useAccountStore } from "@/lib/store/account-store";
import { isPrivateWorkspacePath } from "@/lib/business/workspaces";
import { WorkspaceSkeleton } from "@/components/partner/workspace";

/**
 * Wraps a workspace (/sell, /ride, /collect) in its own header once the person is signed in.
 * Signed-out visitors get the page's landing content with the normal storefront around it.
 */
export function WorkspaceLayout({ children }: { children: ReactNode }) {
  const status = useAccountStore((s) => s.status);
  const pathname = usePathname();
  // The open section is read from ?tab=, which needs a Suspense boundary on prerendered pages.
  const content = <Suspense fallback={<WorkspaceSkeleton />}>{children}</Suspense>;
  if (status === "loading" && isPrivateWorkspacePath(pathname)) {
    return (
      <PartnerShell>
        <WorkspaceSkeleton />
      </PartnerShell>
    );
  }
  if (status !== "signed_in") return content;
  return (
    <PartnerShell>
      <SelfieGate>{content}</SelfieGate>
    </PartnerShell>
  );
}
