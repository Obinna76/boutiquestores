"use client";

import { adminPath } from "@/lib/utils/admin-path";
import Link from "next/link";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useSelectedLayoutSegments } from "next/navigation";
import { signOut } from "firebase/auth";
import { AnimatePresence, motion } from "motion/react";
import { CircleUser, ExternalLink, LogOut, X } from "lucide-react";
import { AdminAuthGate } from "@/components/admin/AdminAuthGate";
import { AdminBottomNav, AdminSideNav, adminHref } from "@/components/admin/AdminNav";
import { AdminCountsProvider, useLoadAdminCounts } from "@/components/admin/admin-counts";
import { AdminSupportProvider, useLoadAdminSupport } from "@/components/admin/admin-support";
import { SectionLink } from "@/components/partner/WorkspaceNav";
import { TopBarBack, type BackTarget } from "@/components/ui/BackButton";
import { recordPageView } from "@/lib/navigation/visit-trail";
import VerifiedBadge from "@/components/ui/VerifiedBadge";
import { WorkspaceSkeleton, greeting, primaryButton, secondaryButton } from "@/components/partner/workspace";
import { DashMotion } from "@/components/ui/motion";
import { getClientAuth, isFirebaseClientConfigured } from "@/lib/firebase/client";
import { shopLink } from "@/lib/utils/shop-link";
import { useAdminStore } from "@/lib/store/admin-store";

/** Every admin page except sign-in, which sits outside this layout: checks access once, then shows the shared frame. */
export function AdminFrame({ children }: { children: ReactNode }) {
  return (
    <AdminAuthGate>
      <Suspense fallback={null}>
        <AdminShell>{children}</AdminShell>
      </Suspense>
    </AdminAuthGate>
  );
}

/** Pages opened from a list show a back button. `segments` are the folders under admin, such as ["orders", "12"]. */
function backTargetFor([section, id, orderId]: string[]): BackTarget | null {
  if (!id) return null;
  if (section === "orders") return { title: "Order", fallback: adminHref("orders") };
  if (section === "sellers") return { title: "Seller", fallback: adminHref("sellers") };
  if (section === "riders") return { title: "Rider", fallback: adminHref("riders") };
  if (section === "officers") return { title: "Collection officer", fallback: adminHref("officers") };
  if (section === "collection") return { title: "Collection centre", fallback: adminHref("collection") };
  if (section === "delivery") return { title: "Delivery", fallback: orderId ? adminPath(`/delivery/${id}`) : adminHref("ready_delivery") };
  return null;
}

function signOutAdmin() {
  if (isFirebaseClientConfigured()) void signOut(getClientAuth());
}

function SignOutButton() {
  return (
    <button
      type="button"
      onClick={signOutAdmin}
      className="-ml-2 inline-flex h-10 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-white/75 hover:text-white focus-visible:outline-2 focus-visible:outline-lime"
    >
      <LogOut className="h-4 w-4" aria-hidden />
      Sign out
    </button>
  );
}

/** The admin's profile button with a greeting, on the left of the top bar. Opens their email, settings and sign-out. */
function AccountMenu({ email }: { email: string | null | undefined }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Close on outside click or Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative min-w-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="group flex max-w-full items-center gap-3 rounded-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand text-white transition group-hover:bg-brand-hover">
          <CircleUser className="h-5 w-5" aria-hidden />
          {/* Sits on the picture's bottom edge with a white ring around it, as on Facebook. */}
          <span className="absolute -right-1 -bottom-0.5 flex rounded-full bg-white p-px">
            <VerifiedBadge size={15} />
          </span>
        </span>
        <span className="sr-only">Your account</span>
        <span className="min-w-0">
          <span className="block truncate text-xs text-[#6E6A63]">{greeting()}</span>
          <span className="block truncate font-sans text-base leading-tight font-extrabold tracking-tight">Store admin</span>
        </span>
      </button>
      {open && (
        <div className="absolute left-0 mt-2 w-72 overflow-hidden rounded-2xl border border-[#ECE8E1] bg-white shadow-xl">
          <div className="border-b border-[#ECE8E1] bg-[#F7F5F2] px-4 py-4">
            <p className="font-sans text-sm font-bold">9ja Boutique Stores</p>
            {email && <p className="mt-0.5 truncate text-xs text-[#6E6A63]">{email}</p>}
          </div>
          <div className="space-y-2 px-4 py-3">
            <SectionLink href={adminHref("settings")} onClick={() => setOpen(false)} className={`${primaryButton} w-full`}>
              Store settings
            </SectionLink>
            <button type="button" onClick={signOutAdmin} className={`${secondaryButton} w-full`}>
              <LogOut className="h-4 w-4" aria-hidden />
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * The frame around every admin page. Desktop: a green sidebar with every section.
 * Phones: a slim header, a bottom bar, and a menu for the rest.
 */
function AdminShell({ children }: { children: ReactNode }) {
  const support = useLoadAdminSupport();
  const counts = useLoadAdminCounts(support.chats);
  const pathname = usePathname();
  const back = backTargetFor(useSelectedLayoutSegments());
  useEffect(() => recordPageView(pathname, "admin"), [pathname]);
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
          <Link href={adminPath()} className="mb-6 shrink-0 px-3">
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
              {back ? <TopBarBack target={back} area="admin" /> : <AccountMenu email={email} />}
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
            <AdminSupportProvider value={support}>
              <Suspense fallback={<WorkspaceSkeleton label="Loading" />}>{children}</Suspense>
            </AdminSupportProvider>
          </div>
        </div>

        <AdminBottomNav counts={counts} menuOpen={menuOpen} onOpenMenu={() => setMenuOpen(true)} />
      </div>
    </AdminCountsProvider>
  );
}
