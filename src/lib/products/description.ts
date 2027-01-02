/** What a seller's new product says, since sellers are not asked to write a description. */
export function defaultDescription(storeName: string): string {
  return `Curated piece from ${storeName.trim()}.`;
}

/** The description, or "" when it is only a filler sentence like the ones above. */
export function realDescription(description: string): string {
  const text = description.trim();
  return /^Curated piece from [^\n]{1,120}\.$/.test(text) ? "" : text;
}
