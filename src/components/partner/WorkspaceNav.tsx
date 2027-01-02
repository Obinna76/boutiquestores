"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { MouseEvent, ReactNode } from "react";
import {
  Boxes,
  CheckCircle2,
  ClipboardList,
  Clock,
  Home,
  Inbox,
  Package,
  Store,
  Truck,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { useWorkspaceBadges } from "@/lib/store/workspace-badges";

export type WorkspaceRole = "rider" | "seller" | "collection";

interface NavItem {
  key: string;
  label: string;
  icon: LucideIcon;
  href: string;
}

/** Where each workspace's account settings are, so they stay within the installed app. */
export function settingsHref(role: WorkspaceRole): string {
  return { seller: "/sell/settings", rider: "/ride/settings", collection: "/collect/settings" }[role];
}

/** The sections of each workspace. `home` is the workspace's own address, e.g. /collect/lagos. */
function navItems(role: WorkspaceRole, home: string): NavItem[] {
  const tab = (key: string) => `${home}?tab=${key}`;
  const profile: NavItem = { key: "profile", label: "Profile", icon: UserRound, href: role === "rider" ? "/ride/profile" : "/collect/profile" };
  if (role === "seller") {
    return [
      { key: "overview", label: "Home", icon: Home, href: home },
      { key: "orders", label: "Orders", icon: ClipboardList, href: tab("orders") },
      { key: "products", label: "Products", icon: Package, href: tab("products") },
      // A seller's own page is their shop. Their settings are behind the button in the top bar.
      { key: "profile", label: "My shop", icon: Store, href: "/sell/shop" },
    ];
  }
  if (role === "rider") {
    return [
      { key: "home", label: "Home", icon: Home, href: home },
      { key: "offers", label: "Offers", icon: Inbox, href: tab("offers") },
      { key: "deliveries", label: "Deliveries", icon: Truck, href: tab("deliveries") },
      { key: "delivered", label: "Delivered", icon: CheckCircle2, href: tab("delivered") },
      profile,
    ];
  }
  return [
    { key: "overview", label: "Home", icon: Home, href: home },
    { key: "confirm", label: "Confirm", icon: Boxes, href: tab("confirm") },
    { key: "submit", label: "Expected", icon: Clock, href: tab("submit") },
    { key: "bucket", label: "Bus", icon: Truck, href: tab("bucket") },
    profile,
  ];
}

/** Which section a page belongs to, so order and delivery pages keep their section highlighted. */
function activeKey(pathname: string, tab: string | null, items: NavItem[]): string {
  // The seller's profile is opened from the top bar, so it belongs to no section.
  if (pathname === "/sell/profile") return "";
  if (/^\/(ride|collect)\/(profile|settings)$/.test(pathname) || pathname === "/sell/shop" || pathname === "/sell/settings") return "profile";
  if (pathname.startsWith("/sell/orders")) return "orders";
  if (pathname.startsWith("/ride/delivery")) return "deliveries";
  if (pathname.startsWith("/ride/bucket")) return "offers";
  if (pathname.startsWith("/ride/list/")) {
    if (pathname.endsWith("-waiting")) return "offers";
    return pathname.endsWith("delivered") ? "delivered" : "deliveries";
  }
  return items.some((item) => item.key === tab) ? (tab as string) : items[0].key;
}

/**
 * A link between sections. On the same page it only changes ?tab=, so the switch is instant
 * and the browser's Back button still works.
 */
export function SectionLink({
  href,
  children,
  onClick,
  ...rest
}: { href: string; children: ReactNode } & Omit<React.ComponentProps<typeof Link>, "href">) {
  const pathname = usePathname();
  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    if (href.split("?")[0] !== pathname) return;
    event.preventDefault();
    window.history.pushState(null, "", href);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  return (
    <Link href={href} onClick={handleClick} {...rest}>
      {children}
    </Link>
  );
}

function Badge({ count, className = "" }: { count: number; className?: string }) {
  if (count <= 0) return null;
  return (
    <span className={`min-w-5 rounded-full bg-lime px-1.5 text-center text-[11px] leading-5 font-bold text-brand tabular-nums ${className}`}>
      {count > 99 ? "99+" : count}
      <span className="sr-only"> waiting</span>
    </span>
  );
}

function useNav(role: WorkspaceRole, home: string) {
  const items = navItems(role, home);
  const active = activeKey(usePathname(), useSearchParams().get("tab"), items);
  const counts = useWorkspaceBadges((s) => s.counts);
  return { items, active, counts };
}

/** Desktop: the list inside the green sidebar. */
export function WorkspaceSideNav({ role, home }: { role: WorkspaceRole; home: string }) {
  const { items, active, counts } = useNav(role, home);
  return (
    <nav aria-label="Workspace sections" className="flex flex-col gap-1">
      {items.map(({ key, label, icon: Icon, href }) => {
        const selected = key === active;
        return (
          <SectionLink
            key={key}
            href={href}
            aria-current={selected ? "page" : undefined}
            className={`flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-lime ${
              selected ? "bg-white/12 text-white" : "text-white/75 hover:bg-white/6 hover:text-white"
            }`}
          >
            <Icon className={`h-[18px] w-[18px] ${selected ? "text-lime" : ""}`} aria-hidden />
            {label}
            <Badge count={counts[key] ?? 0} className="ml-auto" />
          </SectionLink>
        );
      })}
    </nav>
  );
}

/** Phones and tablets: a bar fixed to the bottom of the screen, within thumb reach. */
export function WorkspaceBottomNav({ role, home }: { role: WorkspaceRole; home: string }) {
  const { items, active, counts } = useNav(role, home);
  return (
    <nav
      aria-label="Workspace sections"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E7E3DB] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <div className="mx-auto flex h-16 max-w-lg items-stretch px-1">
        {items.map(({ key, label, icon: Icon, href }) => {
          const selected = key === active;
          return (
            <SectionLink
              key={key}
              href={href}
              aria-current={selected ? "page" : undefined}
              className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand ${
                selected ? "text-brand" : "text-[#6E6A63]"
              }`}
            >
              <span className={`relative flex h-7 w-12 items-center justify-center rounded-full transition-colors ${selected ? "bg-brand text-lime" : ""}`}>
                <Icon className="h-[18px] w-[18px]" aria-hidden />
                <Badge count={counts[key] ?? 0} className="absolute -top-1.5 -right-1 ring-2 ring-white" />
              </span>
              <span className="truncate">{label}</span>
            </SectionLink>
          );
        })}
      </div>
    </nav>
  );
}
