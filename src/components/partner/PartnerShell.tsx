"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { signOut } from "firebase/auth";
import { CircleUser, LogOut } from "lucide-react";
import { InstallAppButton } from "@/components/partner/InstallAppButton";
import { getClientAuth, isFirebaseClientConfigured } from "@/lib/firebase/client";
import { useAccountStore } from "@/lib/store/account-store";
import { stateName } from "@/lib/constants/nigeria-states";
import { fetchMyRider } from "@/lib/riders/client";
import { fetchMySeller } from "@/lib/sellers/client";
import { fetchMyOfficer } from "@/lib/officers/client";
import { isPrivateWorkspacePath } from "@/lib/business/workspaces";
import { STORE_INFO } from "@/lib/constants/store";
import { BackButton, TopBarBack, type BackTarget } from "@/components/ui/BackButton";
import { recordPageView } from "@/lib/navigation/visit-trail";
import { shopLink } from "@/lib/utils/shop-link";
import { StatusBadge } from "@/components/partner/ui";
import { sellerPageFor, type SellerPageInfo } from "@/components/partner/seller-page";
import { greeting } from "@/components/partner/workspace";
import { profileHref, WorkspaceBottomNav, WorkspaceSideNav, type WorkspaceRole as Role } from "@/components/partner/WorkspaceNav";

const ROLE_LABEL: Record<Role, string> = {
  rider: "Rider",
  seller: "Seller",
  collection: "Collection officer",
};

/** Name shown on the install button for each workspace. */
const APP_LABEL: Record<Role, string> = {
  rider: "Rider app",
  seller: "Seller app",
  collection: "Collection app",
};

/** These open in a new tab, so nobody loses a half-filled application. */
const FOOTER_LINKS: [label: string, href: string][] = [
  ["WhatsApp support", `https://wa.me/${STORE_INFO.whatsappNumber}`],
  ["Privacy", shopLink("/privacy")],
  ["Terms", shopLink("/terms")],
];

/** Which partner workspace the URL is in, or null for the app's own pages. */
export function partnerRoleFor(pathname: string): Role | null {
  if (pathname.startsWith("/ride")) return "rider";
  if (pathname.startsWith("/sell")) return "seller";
  if (pathname.startsWith("/collect")) return "collection";
  return null;
}

/** Pages opened from a list show a back button. The sections in the menu do not need one. */
function backTargetFor(pathname: string): BackTarget | null {
  if (pathname.startsWith("/ride/delivery/")) return { title: "Delivery", fallback: "/ride?tab=deliveries" };
  if (pathname.startsWith("/ride/bucket/")) return { title: "Bus bucket", fallback: "/ride?tab=offers" };
  return null;
}

interface ProfileDetails {
  name: string;
  status?: string;
  /** The address of this person's workspace home. */
  home: string;
  rows: [string, string | undefined][];
}

/** Reads which seller page is open. Kept apart because reading ?tab= and ?section= needs its own Suspense. */
function SellerPageReader({ children }: { children: (page: SellerPageInfo | null) => React.ReactNode }) {
  const page = sellerPageFor(usePathname(), useSearchParams());
  return children(page);
}

/** Each role's own application record, reduced to what the profile shows. */
async function loadProfile(role: Role): Promise<ProfileDetails | null> {
  if (role === "rider") {
    const r = await fetchMyRider();
    if (!r) return null;
    return {
      name: r.name || "Your profile",
      status: r.status ?? "approved",
      home: "/ride",
      rows: [
        ["WhatsApp", r.whatsappNumber ?? r.phone],
        ["State", r.state ? stateName(r.state) : undefined],
        ["Vehicle", r.vehicleType],
        ["Plate number", r.plateNumber],
      ],
    };
  }
  if (role === "seller") {
    const s = await fetchMySeller();
    if (!s) return null;
    return {
      name: s.businessName,
      status: s.status,
      home: "/sell/dashboard",
      rows: [
        ["WhatsApp", s.whatsappNumber],
        ["State", s.state ? stateName(s.state) : undefined],
        ["Business address", s.businessAddress],
      ],
    };
  }
  const o = await fetchMyOfficer();
  if (!o) return null;
  return {
    name: o.name,
    status: o.status,
    home: `/collect/${o.state}`,
    rows: [
      ["WhatsApp", o.whatsappNumber],
      ["Collection centre", stateName(o.state)],
    ],
  };
}

function initialsOf(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "?";
}

/**
 * The frame around every partner workspace. Desktop: a green sidebar with the sections.
 * Phones: a slim header and a bottom bar. The profile icon opens the worker's details.
 * `wide` is for public landing pages, which set their own width and spacing.
 */
export function PartnerShell({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  const pathname = usePathname();
  const role = partnerRoleFor(pathname);
  const user = useAccountStore((s) => s.user);
  const status = useAccountStore((s) => s.status);
  const openAuth = useAccountStore((s) => s.openAuth);
  const [open, setOpen] = useState(false);
  const [profile, setProfile] = useState<ProfileDetails | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => recordPageView(pathname, "business"), [pathname]);

  useEffect(() => {
    if (!role || status !== "signed_in") return;
    let active = true;
    loadProfile(role)
      .then((p) => active && setProfile(p))
      .catch((err: unknown) => active && setProfileError(err instanceof Error ? err.message : "Could not load your details."))
      .finally(() => active && setProfileLoaded(true));
    return () => {
      active = false;
    };
  }, [role, status]);

  // Close the profile menu on outside click or Escape.
  useEffect(() => {
    if (!open) return;
    function onDown(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function handleSignOut() {
    setOpen(false);
    if (isFirebaseClientConfigured()) void signOut(getClientAuth());
  }

  // The section navigation appears once the person is approved. Applicants see only their application.
  const nav = role && status === "signed_in" && profile?.status === "approved" ? { role, home: profile.home } : null;
  // While the profile loads, keep the sidebar's space so the page does not jump sideways.
  const sidebar = !!role && (!!nav || (status === "loading" && isPrivateWorkspacePath(pathname)) || (status === "signed_in" && !profile && !profileError && !profileLoaded));

  // Partners see their profile button, a greeting and their name on the left, in place of the store name.
  const identityLeft = !!role && status === "signed_in" && (!!profile || !profileLoaded);
  const back = status === "signed_out" ? null : backTargetFor(pathname);
  /** `greet` puts the greeting and name beside the profile button. */
  const profileMenu = (greet: boolean) => (
    <div ref={menuRef} className="relative min-w-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="group flex max-w-full items-center gap-3 rounded-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand text-white transition group-hover:bg-brand-hover">
          {profile ? (
            <span aria-hidden className="text-xs font-bold">{initialsOf(profile.name)}</span>
          ) : (
            <CircleUser className="h-5 w-5" aria-hidden />
          )}
        </span>
        <span className="sr-only">Your profile</span>
        {greet && profile && (
          <span className="min-w-0">
            <span className="block truncate text-xs text-[#6E6A63]">{greeting()}</span>
            <span className="block truncate font-sans text-base leading-tight font-extrabold tracking-tight">{profile.name}</span>
          </span>
        )}
      </button>

      {open && (
        <div className={`absolute ${identityLeft ? "left-0" : "right-0"} mt-2 w-72 overflow-hidden rounded-2xl border border-[#ECE8E1] bg-white shadow-xl`}>
          <div className="border-b border-[#ECE8E1] bg-[#F7F5F2] px-4 py-4">
            <p className="font-sans text-sm font-bold">{profile?.name ?? "Your profile"}</p>
            <p className="mt-0.5 truncate text-[11px] text-[#6E6A63]">{user?.email}</p>
            {profile?.status && (
              <div className="mt-2">
                <StatusBadge status={profile.status} />
              </div>
            )}
          </div>
          {role && (
            <div className="border-b border-[#ECE8E1] px-4 py-3">
              <Link
                href={profileHref(role)}
                onClick={() => setOpen(false)}
                className="block rounded-full bg-brand px-4 py-2 text-center text-xs font-semibold text-white hover:bg-brand-hover"
              >
                View and edit profile
              </Link>
            </div>
          )}
          <dl className="space-y-2.5 px-4 py-4 text-xs">
            {(profile?.rows ?? [])
              .filter(([, value]) => !!value)
              .map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                  <dt className="text-[#6E6A63]">{label}</dt>
                  <dd className="text-right font-medium text-[#111111]">{value}</dd>
                </div>
              ))}
            {profileError && <p className="text-red-700">{profileError}</p>}
          </dl>
          <div className="border-t border-[#ECE8E1] px-4 py-3">
            <button
              type="button"
              onClick={handleSignOut}
              className="flex w-full items-center justify-center gap-2 rounded-full border border-[#111111] px-4 py-2 text-xs font-semibold text-[#111111] hover:bg-brand hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden />
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );

  const mainBar = (
    <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
      {back ? (
        <TopBarBack target={back} area="business" />
      ) : identityLeft ? (
        profileMenu(true)
      ) : (
        <Link
          href="/business"
          className={`min-w-0 font-sans text-sm leading-tight font-extrabold tracking-tight ${sidebar ? "lg:invisible" : ""}`}
        >
          <span className="block truncate">9ja Boutique Stores</span>
          <span className="block truncate text-xs font-medium tracking-normal text-[#6E6A63]">{role ? ROLE_LABEL[role] : "Business"}</span>
        </Link>
      )}

      <div className="flex shrink-0 items-center gap-2">
        {role && <InstallAppButton appName={APP_LABEL[role]} />}
        {status === "signed_in" ? (
          !identityLeft && !back && profileMenu(false)
        ) : status === "signed_out" ? (
          <button
            type="button"
            onClick={() => openAuth("login")}
            className="h-10 shrink-0 whitespace-nowrap rounded-full bg-brand px-4 text-xs font-semibold text-white transition hover:bg-brand-hover"
          >
            Sign in
          </button>
        ) : null}
      </div>
    </div>
  );

  /** A seller's other pages: the page name in the middle, with the back or profile button on the left. */
  const titledBar = (page: SellerPageInfo) => (
    <div className="mx-auto grid h-16 max-w-6xl grid-cols-[2.5rem_minmax(0,1fr)_2.5rem] items-center gap-3 px-4 sm:px-6 lg:px-8">
      {page.back ? <BackButton fallback={page.back.fallback} area="business" /> : profileMenu(false)}
      {/* Not a heading: each page has its own h1. */}
      <p className="truncate text-center font-sans text-base font-bold sm:text-lg">{page.title}</p>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F5F2] text-[#111111]">
      {sidebar && (
        <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col bg-brand px-4 py-6 text-white lg:flex">
          <Link href="/business" className="px-3 font-sans text-base font-extrabold tracking-tight">
            9ja Boutique Stores
          </Link>
          <p className="mt-0.5 mb-8 px-3 text-xs text-white/70">{ROLE_LABEL[role]} workspace</p>
          {nav && (
            <Suspense fallback={null}>
              <WorkspaceSideNav {...nav} />
            </Suspense>
          )}
          {nav && profile && (
            <div className="mt-auto border-t border-white/12 px-3 pt-4">
              <p className="truncate text-sm font-semibold">{profile.name}</p>
              <p className="truncate text-xs text-white/70">{user?.email}</p>
              <button
                type="button"
                onClick={handleSignOut}
                className="mt-2 -ml-2 inline-flex h-10 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-white/75 hover:text-white focus-visible:outline-2 focus-visible:outline-lime"
              >
                <LogOut className="h-4 w-4" aria-hidden />
                Sign out
              </button>
            </div>
          )}
        </aside>
      )}

      <div className={sidebar ? "lg:pl-64" : ""}>
        <header className="sticky top-0 z-30 border-b border-[#ECE8E1] bg-white/95 backdrop-blur">
          {role === "seller" && status === "signed_in" ? (
            <Suspense fallback={<div className="h-16" />}>
              <SellerPageReader>{(page) => (page ? titledBar(page) : mainBar)}</SellerPageReader>
            </Suspense>
          ) : (
            mainBar
          )}
        </header>

        <div className={wide ? "" : `mx-auto max-w-6xl px-4 pt-6 sm:px-6 lg:px-8 lg:pt-8 ${nav ? "pb-[calc(env(safe-area-inset-bottom)+7rem)] lg:pb-12" : "pb-12"}`}>
          {children}
        </div>

        {/* Hidden inside a workspace, where the bottom bar and sidebar are. */}
        {!sidebar && (
          <footer className="border-t border-[#ECE8E1] px-4 py-6">
            <nav aria-label="Help and policies" className="flex flex-wrap items-center justify-center gap-x-6 text-xs font-medium text-[#4D4942]">
              {FOOTER_LINKS.map(([label, href]) => (
                <a key={label} href={href} target="_blank" rel="noopener noreferrer" className="py-2.5 hover:text-[#111111] hover:underline">
                  {label}
                </a>
              ))}
            </nav>
          </footer>
        )}
      </div>

      {nav && (
        <Suspense fallback={null}>
          <WorkspaceBottomNav {...nav} />
        </Suspense>
      )}
    </div>
  );
}
