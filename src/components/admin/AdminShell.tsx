"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { signOut } from "firebase/auth";
import { AnimatePresence, motion } from "motion/react";
import { ExternalLink, LogOut, X } from "lucide-react";
import { AdminAuthGate } from "@/components/admin/AdminAuthGate";
import { AdminBottomNav, AdminSideNav } from "@/components/admin/AdminNav";
import { AdminCountsProvider, useLoadAdminCounts } from "@/components/admin/admin-counts";
import { WorkspaceSkeleton } from "@/components/partner/workspace";
import { DashMotion } from "@/components/ui/motion";
import { getClientAuth, isFirebaseClientConfigured } from "@/lib/firebase/client";
import { shopLink } from "@/lib/utils/shop-link";
import { useAdminStore } from "@/lib/store/admin-store";

/** Every admin page except the sign-in page: checks access once, then shows the shared frame. */
export function AdminFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/admin/login") return <>{children}</>;
  return (
    <AdminAuthGate>
      <Suspense fallback={null}>
        <AdminShell>{children}</AdminShell>
      </Suspense>
    </AdminAuthGate>
  );
}

function SignOutButton() {
  return (
    <button
      type="button"
      onClick={() => {
        if (isFirebaseClientConfigured()) void signOut(getClientAuth());
      }}
      className="-ml-2 inline-flex h-10 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-white/75 hover:text-white focus-visible:outline-2 focus-visible:outline-lime"
    >
      <LogOut className="h-4 w-4" aria-hidden />
      Sign out
    </button>
  );
}

/**
 * The frame around every admin page. Desktop: a green sidebar with every section.
 * Phones: a slim header, a bottom bar, and a menu for the rest.
 */
function AdminShell({ children }: { children: ReactNode }) {
  const counts = useLoadAdminCounts();
  const syncError = useAdminStore((s) => s.syncError);
  const [menuOpen, setMenuOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  // Products, orders and settings stay in sync for as long as any admin page is open.
  useEffect(() => {
    if (!isFirebaseClientConfigured()) return;
    return useAdminStore.getState().startSync();
  }, []);

  // While the menu is open: Escape closes it and the page behind does not scroll.
  useEffect(() => {
    if (!menuOpen) return;
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      opener?.focus();
    };
  }, [menuOpen]);

  const email = isFirebaseClientConfigured() ? getClientAuth().currentUser?.email : null;
  const brandName = (
    <>
      <span className="block font-sans text-base font-extrabold tracking-tight">9ja Boutique Stores</span>
      <span className="mt-0.5 block text-xs text-white/70">Store admin</span>
    </>
  );
  const account = (
    <div className="border-t border-white/12 px-3 pt-4">
      {email && <p className="truncate text-sm font-semibold">{email}</p>}
      <SignOutButton />
    </div>
  );

  return (
    <AdminCountsProvider value={counts}>
      <div className="min-h-screen bg-[#F7F5F2] text-[#111111]">
        <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col bg-brand px-4 pt-6 pb-4 text-white lg:flex">
          <Link href="/admin" className="mb-6 shrink-0 px-3">
            {brandName}
          </Link>
          <div className="-mx-4 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6 [scrollbar-color:#ffffff40_transparent] [scrollbar-width:thin]">
            <AdminSideNav counts={counts} />
          </div>
          {account}
        </aside>

        <DashMotion>
          <AnimatePresence>
            {menuOpen && (
              <div key="menu" className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 bg-black/50"
                  onClick={() => setMenuOpen(false)}
                />
                <motion.div
                  initial={{ x: "100%" }}
                  animate={{ x: 0 }}
                  exit={{ x: "100%" }}
                  className="absolute inset-y-0 right-0 flex w-[19rem] max-w-[88vw] flex-col bg-brand px-4 pt-5 pb-[calc(env(safe-area-inset-bottom)+1rem)] text-white shadow-xl"
                >
                  <div className="mb-5 flex shrink-0 items-start justify-between gap-3 pl-3">
                    <p>{brandName}</p>
                    <button
                      ref={closeRef}
                      type="button"
                      onClick={() => setMenuOpen(false)}
                      aria-label="Close menu"
                      className="-mt-1 flex h-11 w-11 items-center justify-center rounded-full text-white/80 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-lime"
                    >
                      <X className="h-5 w-5" aria-hidden />
                    </button>
                  </div>
                  <div className="-mx-4 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6">
                    <AdminSideNav counts={counts} onNavigate={() => setMenuOpen(false)} />
                  </div>
                  {account}
                </motion.div>
              </div>
            )}
          </AnimatePresence>
        </DashMotion>

        <div className="lg:pl-64">
          <header className="sticky top-0 z-30 border-b border-[#ECE8E1] bg-white/95 backdrop-blur">
            <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
              <Link href="/admin" className="min-w-0 font-sans text-sm leading-tight font-extrabold tracking-tight lg:invisible">
                <span className="block truncate">9ja Boutique Stores</span>
                <span className="block truncate text-xs font-medium tracking-normal text-[#6E6A63]">Store admin</span>
              </Link>
              <a
                href={shopLink("/")}
                target="_blank"
                rel="noopener"
                className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-[#DED9D0] bg-white px-4 text-sm font-semibold transition hover:border-brand hover:bg-[#F6FAF8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              >
                View store
                <ExternalLink className="h-4 w-4" aria-hidden />
              </a>
            </div>
          </header>

          <div className="mx-auto max-w-6xl px-4 pt-6 pb-[calc(env(safe-area-inset-bottom)+7rem)] sm:px-6 lg:px-8 lg:pt-8 lg:pb-12">
            {syncError && (
              <p role="alert" className="mb-5 rounded-2xl bg-rose-50 px-4 py-3 text-sm text-rose-800">
                {syncError}
              </p>
            )}
            <Suspense fallback={<WorkspaceSkeleton label="Loading" />}>{children}</Suspense>
          </div>
        </div>

        <AdminBottomNav counts={counts} menuOpen={menuOpen} onOpenMenu={() => setMenuOpen(true)} />
      </div>
    </AdminCountsProvider>
  );
}
