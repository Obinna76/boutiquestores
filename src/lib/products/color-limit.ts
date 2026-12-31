/** The most colours one product can have, matching the number of photos it can have. */
export const MAX_PRODUCT_COLORS = 6;

const colorKey = (name: string) => name.trim().toLowerCase();

/** How many different colours are named. "Red" and "red " are one colour. */
export function countColors(names: string[]): number {
  return new Set(names.map(colorKey)).size;
}

/** The sizes of the first colours only, in the order the shop shows them. Later colours are left out. */
export function keepFirstColors<T extends { color: string }>(variants: T[]): T[] {
  const kept = new Set([...new Set(variants.map((v) => colorKey(v.color)))].slice(0, MAX_PRODUCT_COLORS));
  return variants.filter((v) => kept.has(colorKey(v.color)));
}
