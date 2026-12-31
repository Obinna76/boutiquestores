/** Reads a site address from a setting. "admin.example.com" and "https://admin.example.com/" both work. Null when unset or not an address. */
export function parseSiteUrl(value: string | undefined): URL | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  try {
    return new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    console.error(`[site-url] "${trimmed}" is not a valid address, so it is ignored.`);
    return null;
  }
}
