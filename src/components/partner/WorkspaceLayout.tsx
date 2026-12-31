"use client";

import { Suspense, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { PartnerShell } from "@/components/partner/PartnerShell";
import { SelfieGate } from "@/components/business/SelfieGate";
import { useAccountStore } from "@/lib/store/account-store";
import { isPrivateWorkspacePath, WORKSPACE_PATHS } from "@/lib/business/workspaces";
import { WorkspaceSkeleton } from "@/components/partner/workspace";

/** Pages that show a public landing page to signed-out visitors. */
const LANDING_PATHS: string[] = [...WORKSPACE_PATHS, "/sell/dashboard"];

/** Wraps a workspace (/sell, /ride, /collect) in the business frame, signed in or not. */
export function WorkspaceLayout({ children }: { children: ReactNode }) {
  const status = useAccountStore((s) => s.status);
  const uid = useAccountStore((s) => s.user?.uid);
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
  // A new account starts with a fresh frame, so nothing from the last person is left on screen.
  return (
    <PartnerShell key={uid ?? "guest"} wide={status === "signed_out" && LANDING_PATHS.includes(pathname)}>
      {status === "signed_in" ? <SelfieGate>{content}</SelfieGate> : content}
    </PartnerShell>
  );
}
