import type { BackTarget } from "@/components/ui/BackButton";
import { RIDER_SECTION_TITLES, isRiderSection } from "@/components/rider/rider-sections";
import { parseProfileSection, profileSectionTitle, type ProfileRole } from "@/lib/sellers/profile-sections";

export interface WorkspacePageInfo {
  /** Shown in the middle of the top bar. */
  title: string;
  /** Set on pages opened from another page. */
  back?: BackTarget;
}

type Params = { get: (key: string) => string | null };

const TAB_TITLES: Record<ProfileRole, Record<string, string>> = {
  seller: { orders: "Orders", products: "Products" },
  rider: { offers: "Offers", deliveries: "Deliveries", delivered: "Delivered" },
  collection: { confirm: "Confirm goods", submit: "Expected goods", bucket: "Bus hand-over" },
};

function opened(title: string, fallback: string): WorkspacePageInfo {
  return { title, back: { title, fallback } };
}

function profilePage(role: ProfileRole, path: string, params: Params, main: WorkspacePageInfo): WorkspacePageInfo {
  const section = parseProfileSection(params.get("section"));
  return section ? opened(profileSectionTitle(section, role), path) : main;
}

/** The tab open on a workspace's home address, or null on the home screen itself. */
function tabPage(role: ProfileRole, params: Params): WorkspacePageInfo | null {
  const tab = params.get("tab");
  return tab !== null && Object.hasOwn(TAB_TITLES[role], tab) ? { title: TAB_TITLES[role][tab] } : null;
}

/** The top bar of a partner page. Null on a workspace's home screen, which greets the person instead. */
export function workspacePageFor(pathname: string, params: Params): WorkspacePageInfo | null {
  if (pathname === "/sell/dashboard") return tabPage("seller", params);
  if (pathname === "/sell/products/new") return opened("Add product", "/sell/dashboard?tab=products");
  if (pathname === "/sell/shop") return { title: "My shop" };
  if (pathname === "/sell/profile") return opened("Profile", "/sell/dashboard");
  if (pathname === "/sell/settings") return profilePage("seller", pathname, params, opened("Settings", "/sell/shop"));
  if (pathname.startsWith("/sell/orders/")) return opened("Order", "/sell/dashboard?tab=orders");
  if (pathname === "/sell") return { title: "Application" };

  if (pathname === "/ride") return tabPage("rider", params);
  if (pathname === "/ride/profile") return { title: "Profile" };
  if (pathname === "/ride/settings") return profilePage("rider", pathname, params, opened("Settings", "/ride/profile"));
  if (pathname.startsWith("/ride/delivery/")) return opened("Delivery", "/ride?tab=deliveries");
  if (pathname.startsWith("/ride/bucket/")) return opened("Bus bucket", "/ride?tab=offers");
  if (pathname.startsWith("/ride/list/")) {
    const section = pathname.slice("/ride/list/".length);
    return isRiderSection(section) ? opened(RIDER_SECTION_TITLES[section], "/ride") : null;
  }

  if (pathname === "/collect/profile") return { title: "Profile" };
  if (pathname === "/collect/settings") return profilePage("collection", pathname, params, opened("Settings", "/collect/profile"));
  if (pathname === "/collect") return { title: "Application" };
  return pathname.startsWith("/collect/") ? tabPage("collection", params) : null;
}
