/** The pages inside a partner's profile, each opened with ?section=. Riders and officers use some of them. */
export const PROFILE_SECTIONS = {
  details: "Business details",
  sells: "What you sell",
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

export type ProfileRole = "seller" | "rider" | "collection";

/** Riders and officers are people, not businesses, so their details page is named for them. */
export function profileSectionTitle(section: ProfileSection, role: ProfileRole): string {
  return section === "details" && role !== "seller" ? "My details" : PROFILE_SECTIONS[section];
}
