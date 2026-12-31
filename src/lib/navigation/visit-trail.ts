/**
 * The store pages visited in this tab, most recent last. Used by the back button so it only
 * goes back to a page inside the store, and otherwise goes to the landing page.
 */
const TRAIL_KEY = "ogobest-visit-trail";
/** The business and admin areas keep their own trails, so the shop's back button never leads into them. */
export type VisitArea = "shop" | "business" | "admin";
const MAX_TRAIL = 50;

function keyFor(area: VisitArea): string {
  return area === "shop" ? TRAIL_KEY : `${TRAIL_KEY}-${area}`;
}

function readTrail(area: VisitArea): string[] {
  try {
    const raw = window.sessionStorage.getItem(keyFor(area));
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((p): p is string => typeof p === "string") : [];
  } catch {
    return [];
  }
}

function writeTrail(area: VisitArea, trail: string[]) {
  try {
    window.sessionStorage.setItem(keyFor(area), JSON.stringify(trail.slice(-MAX_TRAIL)));
  } catch {
    // Storage can be blocked. The back button then falls back to the landing page.
  }
}

/** Call on every page view. Going back to the previous page removes the current entry instead of adding one. */
export function recordPageView(pathname: string, area: VisitArea = "shop") {
  const trail = readTrail(area);
  if (trail[trail.length - 1] === pathname) return;
  if (trail.length > 1 && trail[trail.length - 2] === pathname) {
    writeTrail(area, trail.slice(0, -1));
    return;
  }
  writeTrail(area, [...trail, pathname]);
}

/** True when this tab has an earlier store page to return to. */
export function canGoBackInStore(area: VisitArea = "shop"): boolean {
  return readTrail(area).length > 1;
}
