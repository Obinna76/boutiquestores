import type { CategoryInfo, TrackingStatus } from "@/types/store";

/** The WhatsApp chat line, digits only with the country code. */
const WHATSAPP_NUMBER = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "2347083316507";

export const STORE_INFO = {
  name: "9ja Boutique Stores",
  tagline: "Curated fashion, shoes, bags & accessories across Nigeria.",
  description:
    "9ja Boutique Stores is an online fashion marketplace for Nigeria. Shop women's wear, men's wear, shoes, bags and accessories from different boutiques, with delivery to every state. Visit us at Alaba Market, Lagos (head office) or Ogbete Main Market, Enugu.",
  address: {
    street: "Alaba Market",
    city: "Lagos",
    postalCode: "",
    state: "Lagos",
    country: "Nigeria",
    full: "Alaba Market, Lagos State, Nigeria (head office)",
  },
  hours: {
    summary: "Monday – Saturday: 8:00 AM – 4:00 PM (Closed Sundays)",
    days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    opens: "08:00",
    closes: "16:00",
  },
  /** Phone calls and WhatsApp use different numbers. */
  phoneDisplay: "+234 806 048 5149",
  phoneHref: "tel:+2348060485149",
  whatsappNumber: WHATSAPP_NUMBER,
  /** Built from the number the links open, so the two can never differ. */
  whatsappDisplay: WHATSAPP_NUMBER.replace(/^(234)(\d{3})(\d{3})(\d{4})$/, "+$1 $2 $3 $4"),
  highlights: [
    "Unisex business",
    "Wheelchair-friendly entrance",
    "In-store shopping & delivery",
  ],
} as const;

export const CATEGORIES: CategoryInfo[] = [
  {
    slug: "womens-wear",
    name: "Women's Wear",
    description: "Dresses, two-piece sets, tops, and tailored essentials.",
  },
  {
    slug: "mens-wear",
    name: "Men's Wear",
    description: "Shirts, polos, knitwear, and smart-casual pieces.",
  },
  {
    slug: "shoes",
    name: "Shoes",
    description: "Heels, loafers, sneakers, and everyday footwear.",
  },
  {
    slug: "bags",
    name: "Bags",
    description: "Structured totes, crossbody bags, and clutches.",
  },
  {
    slug: "accessories",
    name: "Accessories",
    description: "Sunglasses, belts, scarves, and statement pieces.",
  },
];

export const TRACKING_STAGE_LABELS: Record<TrackingStatus, string> = {
  order_placed: "Order Placed",
  payment_confirmed: "Payment Confirmed",
  packed: "Packed at Boutique",
  dispatched: "Dispatched",
  in_transit: "In Transit",
  out_for_delivery: "Out for Delivery",
  ready_for_pickup: "Ready for Pickup",
  delivered: "Delivered",
  picked_up: "Picked Up",
  cancelled: "Cancelled",
};
