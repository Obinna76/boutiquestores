import type { CategorySlug } from "@/types/store";

export interface CategoryTone {
  /** Card background. */
  card: string;
  /** Text on the card. */
  text: string;
  /** Solid button in the same colour family. */
  button: string;
}

/** One colour per category, used wherever the landing page shows that category. */
export const CATEGORY_TONES: Record<CategorySlug, CategoryTone> = {
  "womens-wear": { card: "bg-[#F9D7E2]", text: "text-[#5A1630]", button: "bg-[#5A1630] text-white hover:bg-[#7A2445]" },
  "mens-wear": { card: "bg-[#DDEBFB]", text: "text-[#184F90]", button: "bg-[#184F90] text-white hover:bg-[#2263B0]" },
  shoes: { card: "bg-[#FBE9BE]", text: "text-[#6B4300]", button: "bg-[#6B4300] text-white hover:bg-[#875600]" },
  bags: { card: "bg-[#D9F2E7]", text: "text-[#0B5A40]", button: "bg-[#0B5A40] text-white hover:bg-[#0F7A56]" },
  accessories: { card: "bg-[#E6E0FA]", text: "text-[#46308F]", button: "bg-[#46308F] text-white hover:bg-[#5A42AB]" },
};
