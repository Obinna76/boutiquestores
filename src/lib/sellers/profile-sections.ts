/** The pages inside the seller's profile, each opened with ?section=. */
export const PROFILE_SECTIONS = {
  details: "Business details",
  photo: "Shop photo and banner",
  link: "Shop link",
  discount: "Discounts",
  bank: "Payout account",
  payouts: "Payout history",
  account: "Account information",
} as const;

export type ProfileSection = keyof typeof PROFILE_SECTIONS;

export function parseProfileSection(value: string | null): ProfileSection | undefined {
  return value !== null && Object.hasOwn(PROFILE_SECTIONS, value) ? (value as ProfileSection) : undefined;
}
