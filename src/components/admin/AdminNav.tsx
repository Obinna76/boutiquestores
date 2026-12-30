"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import {
  AlertTriangle,
  Bike,
  ChevronRight,
  ClipboardCheck,
  CreditCard,
  ExternalLink,
  Gift,
  Home,
  Image as ImageIcon,
  MapPin,
  Megaphone,
  Menu,
  MessagesSquare,
  Package,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Store,
  Truck,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { SectionLink } from "@/components/partner/WorkspaceNav";
import { shopLink } from "@/lib/utils/shop-link";
import type { AdminCounts } from "@/components/admin/admin-counts";

export type AdminTab =
  | "overview"
  | "orders"
  | "store_orders"
  | "confirm_payment"
  | "products"
  | "support"
  | "collection"
  | "ready_delivery"
  | "stuck"
  | "riders"
  | "officers"
  | "sellers"
  | "payouts"
  | "promotions"
  | "referrals"
  | "landing"
  | "customers"
  | "settings";

interface NavItem {
  id: AdminTab;
  label: string;
  icon: LucideIcon;
}

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Store",
    items: [
      { id: "overview", label: "Home", icon: Home },
      { id: "orders", label: "Orders", icon: ShoppingCart },
      { id: "store_orders", label: "Our store orders", icon: Store },
      { id: "confirm_payment", label: "Confirm payment", icon: CreditCard },
      { id: "products", label: "Products", icon: Package },
      { id: "support", label: "Live support", icon: MessagesSquare },
    ],
  },
  {
    label: "Delivery",
    items: [
      { id: "collection", label: "Centres", icon: MapPin },
      { id: "ready_delivery", label: "Ready for delivery", icon: Truck },
      { id: "stuck", label: "Stuck orders", icon: AlertTriangle },
      { id: "riders", label: "Riders", icon: Bike },
      { id: "officers", label: "Collection officers", icon: ClipboardCheck },
    ],
  },
  {
    label: "Business",
    items: [
      { id: "sellers", label: "Sellers", icon: Store },
      { id: "payouts", label: "Payouts", icon: Wallet },
      { id: "promotions", label: "Promotions", icon: Megaphone },
      { id: "referrals", label: "Referrals", icon: Gift },
      { id: "landing", label: "Landing page", icon: ImageIcon },
      { id: "customers", label: "Customers", icon: Users },
      { id: "settings", label: "Settings", icon: Settings },
    ],
  },
];

const ALL_ITEMS = NAV_GROUPS.flatMap((group) => group.items);

/** The four sections used most on a phone. Everything else is behind Menu. */
const BOTTOM_ITEMS: NavItem[] = [
  { id: "overview", label: "Home", icon: Home },
  { id: "orders", label: "Orders", icon: ShoppingCart },
  { id: "confirm_payment", label: "Payments", icon: CreditCard },
  { id: "support", label: "Support", icon: MessagesSquare },
];

export function adminHref(tab: AdminTab): string {
  return tab === "overview" ? "/admin" : `/admin?tab=${tab}`;
}

/** The section named in the address, or the home section when it is missing or unknown. */
export function parseAdminTab(value: string | null): AdminTab {
  return ALL_ITEMS.find((item) => item.id === value)?.id ?? "overview";
}

/** Which section a page belongs to, so an order or seller page keeps its section highlighted. */
function useActiveSection(): AdminTab | "shop" {
  const pathname = usePathname();
  const tab = parseAdminTab(useSearchParams().get("tab"));
  if (pathname.startsWith("/admin/shop")) return "shop";
  if (pathname.startsWith("/admin/orders")) return "orders";
  if (pathname.startsWith("/admin/sellers")) return "sellers";
  if (pathname.startsWith("/admin/riders")) return "riders";
  if (pathname.startsWith("/admin/officers")) return "officers";
  if (pathname.startsWith("/admin/collection")) return "collection";
  if (pathname.startsWith("/admin/delivery")) return "ready_delivery";
  return tab;
}

function Count({ value, quiet = false, label, className = "" }: { value: number | undefined; quiet?: boolean; label: string; className?: string }) {
  if (!value) return null;
  return (
    <span className={`min-w-5 rounded-full px-1.5 text-center text-[11px] leading-5 font-bold tabular-nums ${quiet ? "bg-white/15 text-white" : "bg-lime text-brand"} ${className}`}>
      {value > 99 ? "99+" : value}
      <span className="sr-only"> {label}</span>
    </span>
  );
}

const LINK = "flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-lime";
const IDLE = "text-white/75 hover:bg-white/6 hover:text-white";

/** Every section, grouped. Used in the desktop sidebar and in the phone menu. */
export function AdminSideNav({ counts, onNavigate }: { counts: AdminCounts; onNavigate?: () => void }) {
  const active = useActiveSection();
  const navRef = useRef<HTMLElement>(null);

  // On short screens the open section can be below the fold of the menu.
  useEffect(() => {
    navRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest" });
  }, [active]);

  return (
    <nav ref={navRef} aria-label="Admin sections" className="space-y-6">
      <Link
        href="/admin/shop"
        onClick={onNavigate}
        aria-current={active === "shop" ? "page" : undefined}
        className="flex h-11 items-center gap-3 rounded-xl bg-lime px-3 text-sm font-semibold text-brand transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime"
      >
        <ShoppingBag className="h-[18px] w-[18px]" aria-hidden />
        My shop
        <ChevronRight className="ml-auto h-4 w-4" aria-hidden />
      </Link>

      {NAV_GROUPS.map((group) => (
        <div key={group.label}>
          <p className="mb-1.5 px-3 text-xs font-medium text-white/60">{group.label}</p>
          <ul className="space-y-0.5">
            {group.items.map(({ id, label, icon: Icon }) => {
              const selected = id === active;
              return (
                <li key={id}>
                  <SectionLink
                    href={adminHref(id)}
                    onClick={onNavigate}
                    aria-current={selected ? "page" : undefined}
                    className={`scroll-my-4 ${LINK} ${selected ? "bg-white/12 text-white" : IDLE}`}
                  >
                    <Icon className={`h-[18px] w-[18px] shrink-0 ${selected ? "text-lime" : ""}`} aria-hidden />
                    <span className="truncate">{label}</span>
                    <span className="ml-auto flex items-center gap-1">
                      <Count value={counts[id]} label="waiting" />
                      {id === "collection" && <Count value={counts.yetToSubmit} quiet label="yet to submit" />}
                    </span>
                  </SectionLink>
                </li>
              );
            })}
          </ul>
        </div>
      ))}

      <div>
        <p className="mb-1.5 px-3 text-xs font-medium text-white/60">See the store</p>
        <ul className="space-y-0.5">
          <li>
            <a href={shopLink("/")} target="_blank" rel="noopener" className={`${LINK} ${IDLE}`}>
              <ExternalLink className="h-[18px] w-[18px]" aria-hidden />
              Online store
            </a>
          </li>
          <li>
            <a href={shopLink("/visit-us")} target="_blank" rel="noopener" className={`${LINK} ${IDLE}`}>
              <Store className="h-[18px] w-[18px]" aria-hidden />
              Boutique page
            </a>
          </li>
        </ul>
      </div>
    </nav>
  );
}

/** Phones and tablets: the busiest sections within thumb reach, and a menu for the rest. */
export function AdminBottomNav({ counts, menuOpen, onOpenMenu }: { counts: AdminCounts; menuOpen: boolean; onOpenMenu: () => void }) {
  const active = useActiveSection();
  const inBar = BOTTOM_ITEMS.some((item) => item.id === active);
  // Our store orders are already counted in Orders.
  const elsewhere = ALL_ITEMS.filter((item) => item.id !== "store_orders" && !BOTTOM_ITEMS.some((b) => b.id === item.id)).reduce((sum, item) => sum + (counts[item.id] ?? 0), 0);

  const cell =
    "flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand";
  const face = (Icon: LucideIcon, selected: boolean, count: number | undefined) => (
    <span className={`relative flex h-7 w-12 items-center justify-center rounded-full transition-colors ${selected ? "bg-brand text-lime" : ""}`}>
      <Icon className="h-[18px] w-[18px]" aria-hidden />
      <Count value={count} label="waiting" className="absolute -top-1.5 -right-1 ring-2 ring-white" />
    </span>
  );

  return (
    <nav
      aria-label="Main admin sections"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E7E3DB] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <div className="mx-auto flex h-16 max-w-lg items-stretch px-1">
        {BOTTOM_ITEMS.map(({ id, label, icon }) => {
          const selected = id === active;
          return (
            <SectionLink key={id} href={adminHref(id)} aria-current={selected ? "page" : undefined} className={`${cell} ${selected ? "text-brand" : "text-[#6E6A63]"}`}>
              {face(icon, selected, counts[id])}
              <span className="truncate">{label}</span>
            </SectionLink>
          );
        })}
        <button type="button" onClick={onOpenMenu} aria-haspopup="dialog" aria-expanded={menuOpen} className={`${cell} ${inBar ? "text-[#6E6A63]" : "text-brand"}`}>
          {face(Menu, !inBar, elsewhere)}
          <span className="truncate">Menu</span>
        </button>
      </div>
    </nav>
  );
}
