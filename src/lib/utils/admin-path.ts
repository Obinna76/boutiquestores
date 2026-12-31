/** Set in next.config.ts: empty when admin has its own address, otherwise "/admin". */
const BASE = process.env.NEXT_PUBLIC_ADMIN_BASE ?? "/admin";

/**
 * The address of an admin page. `adminPath("/orders/12")` is "/orders/12" on admin's own address and
 * "/admin/orders/12" elsewhere. Leave the path out for the admin home, or pass only a query: `adminPath("?tab=orders")`.
 */
export function adminPath(path = ""): string {
  const full = `${BASE}${path}`;
  return full.startsWith("/") ? full : `/${full}`;
}
