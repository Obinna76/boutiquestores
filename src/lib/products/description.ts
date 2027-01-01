/** What the product form used to save when the description was left empty. It tells a buyer nothing. */
const FILLER = "Curated piece from 9ja Boutique Stores.";

/** The shortest description a seller may give a new product. */
export const MIN_DESCRIPTION = 30;

/** The description, or "" when it is only the old filler sentence. */
export function realDescription(description: string): string {
  const text = description.trim();
  return text === FILLER ? "" : text;
}

/** What is wrong with a new seller product's description, or null. Products posted earlier are never checked. */
export function descriptionProblem(description: string): string | null {
  return realDescription(description).length < MIN_DESCRIPTION
    ? `Describe the product in at least ${MIN_DESCRIPTION} characters: the material, colour, fit and when to wear it.`
    : null;
}
