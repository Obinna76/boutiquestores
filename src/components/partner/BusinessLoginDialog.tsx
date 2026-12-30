"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { BusinessAuthCard } from "@/components/partner/BusinessAuthCard";
import { partnerRoleFor } from "@/components/partner/PartnerShell";
import { useAccountStore } from "@/lib/store/account-store";

const BUSINESS_TYPE = { seller: "seller", rider: "rider", collection: "collection officer" } as const;

/** The business area's own login popup, opened by the Sign in button in its header. */
export function BusinessLoginDialog() {
  const open = useAccountStore((s) => s.authOpen && s.status === "signed_out");
  const close = useAccountStore((s) => s.closeAuth);
  const role = partnerRoleFor(usePathname());

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, close]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 py-8" role="dialog" aria-modal="true" aria-label="Business log in">
      <div className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl">
        <button
          type="button"
          onClick={close}
          aria-label="Close"
          className="absolute top-3 right-3 flex h-10 w-10 items-center justify-center rounded-full text-[#6E6A63] hover:bg-[#F7F5F2]"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
        <BusinessAuthCard as="h2" businessType={role ? BUSINESS_TYPE[role] : undefined} onLeave={close} />
      </div>
    </div>
  );
}
