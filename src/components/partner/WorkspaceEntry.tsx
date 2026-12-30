"use client";

import type { ReactNode } from "react";
import { useAccountStore } from "@/lib/store/account-store";

/** Shows the landing content to signed-out visitors, and the workspace to everyone else. */
export function WorkspaceEntry({ landing, children }: { landing: ReactNode; children: ReactNode }) {
  const status = useAccountStore((s) => s.status);
  return <>{status === "signed_out" ? landing : children}</>;
}
