/** Client-safe. The short addresses of the three business workspaces. */
export const WORKSPACE_PATHS = ["/sell", "/ride", "/collect"] as const;

export function isWorkspacePath(pathname: string): boolean {
  return WORKSPACE_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

/** Pages under a workspace that are only useful when signed in, so they never flash the storefront while the login is checked. */
export function isPrivateWorkspacePath(pathname: string): boolean {
  return WORKSPACE_PATHS.some((path) => pathname.startsWith(`${path}/`));
}
