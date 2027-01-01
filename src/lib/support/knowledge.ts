import { CATEGORIES, STORE_INFO } from "@/lib/constants/store";
import { FALLBACK_DEFAULTS } from "@/lib/collection/fees";
import { DEFAULT_MIN_ORDER_KOBO, DEFAULT_REWARD_KOBO } from "@/lib/referrals/model";

const SUPPORT_EMAIL = "support@boutiquestores.ng";

const naira = (kobo: number) => `₦${(kobo / 100).toLocaleString("en-NG")}`;

/**
 * Facts the support assistant answers from. Store details come from STORE_INFO,
 * and policy answers match the /returns and /terms pages. If a policy changes,
 * update the matching entry here too.
 */

export interface SupportLink {
  label: string;
  href: string;
}

export interface SupportEntry {
  id: string;
  keywords: string[];
  /** Plain-text answer. Receives the current time so opening-hour answers stay live. */
  answer: (now: Date) => string;
  links?: SupportLink[];
}

export const STORE_WHATSAPP_HREF = `https://wa.me/${STORE_INFO.whatsappNumber}`;

const WHATSAPP_LINK: SupportLink = {
  label: "Chat on WhatsApp",
  href: STORE_WHATSAPP_HREF,
};

/** True when the boutique is open at `now`, using Lagos time (Mon–Sat, 08:00–16:00). */
export function isOpenAt(now: Date): boolean {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Lagos",
    weekday: "short",
    hour: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const weekday = parts.find((p) => p.type === "weekday")?.value ?? "";
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const openHour = Number(STORE_INFO.hours.opens.slice(0, 2));
  const closeHour = Number(STORE_INFO.hours.closes.slice(0, 2));
  return weekday !== "Sun" && hour >= openHour && hour < closeHour;
}

/** When the boutique opens next, such as "today at 8am" or "on Monday at 8am". Use it only while closed. */
export function nextOpening(now: Date): string {
  const openHour = Number(STORE_INFO.hours.opens.slice(0, 2));
  const time = `${openHour}am`;
  // Lagos is one hour ahead of UTC all year.
  const lagos = new Date(now.getTime() + 60 * 60_000);
  const day = lagos.getUTCDay();
  if (day !== 0 && lagos.getUTCHours() < openHour) return `today at ${time}`;
  return day === 6 ? `on Monday at ${time}` : `tomorrow at ${time}`;
}

export const SUPPORT_ENTRIES: SupportEntry[] = [
  {
    id: "greeting",
    keywords: ["hi", "hello", "hey", "good morning", "good afternoon", "good evening", "hiya", "good day", "how far", "how body", "wetin dey happen", "well done"],
    answer: () =>
      `Hello, welcome to ${STORE_INFO.name}. I can help with orders, delivery, returns, refunds, store hours and more. What would you like to know?`,
  },
  {
    id: "thanks",
    keywords: ["thanks", "thank you", "thank", "appreciate", "ok thanks", "okay"],
    answer: () => "You're welcome. Is there anything else I can help you with?",
  },
  {
    id: "human",
    keywords: ["human", "agent", "real person", "speak to someone", "talk to someone", "customer care", "representative", "live chat", "specialist", "support agent", "support team", "live support"],
    answer: () =>
      "I'll pass you to our support team. You can also reach us on WhatsApp.",
    links: [WHATSAPP_LINK],
  },
  {
    id: "hours",
    keywords: ["open", "opening", "close", "closing", "hours", "what time", "sunday", "saturday", "open today", "weekend", "business hours"],
    answer: (now) => {
      const status = isOpenAt(now) ? "We are open now." : "We are closed right now.";
      return `${STORE_INFO.hours.summary}. ${status}`;
    },
  },
  {
    id: "location",
    keywords: ["where", "address", "location", "located", "branch", "store", "shop address", "directions", "visit", "store in lagos", "store in enugu", "shop in lagos", "shop in enugu", "branch in lagos", "branch in enugu", "where is your store", "alaba", "ogbete"],
    answer: () =>
      `Our head office is at Alaba Market, Lagos. We also have a branch at Ogbete Main Market, Enugu. Both are wheelchair-friendly. Our hours are ${STORE_INFO.hours.summary.toLowerCase()}.`,
    links: [{ label: "Visit us", href: "/visit-us" }],
  },
  {
    id: "contact",
    keywords: ["contact", "phone", "call", "number", "whatsapp", "reach", "support number", "phone number", "email", "email address", "support email", "mail"],
    answer: () =>
      `Call us on ${STORE_INFO.phoneDisplay} or message us on WhatsApp at ${STORE_INFO.whatsappDisplay}. You can also email ${SUPPORT_EMAIL}.`,
    links: [WHATSAPP_LINK],
  },
  {
    id: "track-order",
    keywords: ["track order", "track my order", "where is my order", "order status", "tracking", "track", "order code", "where my order", "how far my order", "order update", "order status update"],
    answer: () =>
      "To track your order, open the Track Order page and enter your order code and the phone number you used at checkout.",
    links: [{ label: "Track my order", href: "/track" }],
  },
  {
    id: "delivery",
    keywords: ["deliver", "delivery", "ship", "shipping", "dispatch", "send", "states", "interstate", "how long", "how many days", "when will it arrive", "delivery time", "deliver to", "do you deliver", "how far do you deliver"],
    answer: () =>
      "We deliver to every state in Nigeria. The delivery fee depends on the state you are sending to, and it is shown before you pay. Sellers hand items over for delivery within 48 hours of your payment. Once your order is delivered, tap Received on the tracking page.",
    links: [{ label: "Track my order", href: "/track" }],
  },
  {
    id: "not-received",
    keywords: ["not arrived", "has not arrived", "hasnt arrived", "not received", "havent received", "haven't received", "didnt receive", "didn't receive", "missing item", "missing", "never came", "not delivered", "still not", "where is my package"],
    answer: () =>
      `Sorry about that. Check your order on the Track Order page first. If it still hasn't arrived, WhatsApp us at ${STORE_INFO.whatsappDisplay} with your order code so we can look into it.`,
    links: [{ label: "Track my order", href: "/track" }, WHATSAPP_LINK],
  },
  {
    id: "pickup",
    keywords: ["pickup", "pick up", "collect", "collection", "in store", "instore", "in-store", "collect in person"],
    answer: () =>
      `You can shop and collect in person at our stores in Lagos (Alaba Market) and Enugu (Ogbete Main Market), during opening hours. ${STORE_INFO.hours.summary}. Message us on WhatsApp to confirm your pickup.`,
    links: [WHATSAPP_LINK],
  },
  {
    id: "payment",
    keywords: ["pay", "payment", "paystack", "card", "debit", "transfer", "paid", "payment failed", "charged", "checkout"],
    answer: () =>
      "We accept payment through Paystack. Your order is confirmed once the payment is verified. If you were charged but your order doesn't show, keep your payment receipt and WhatsApp us your order details.",
    links: [WHATSAPP_LINK],
  },
  {
    id: "pay-on-delivery",
    keywords: [
      "pay on delivery", "payment on delivery", "cash on delivery", "pay after delivery", "pay when delivered", "pay at delivery",
      "pay when i receive", "pay when i get it", "pay when it arrives", "pay when it comes", "pay later", "pay cash", "cod", "pod",
    ],
    answer: () =>
      "We don't offer pay on delivery. You pay online through Paystack when you place your order. If a paid order is cancelled before the seller hands it over, you get a full refund.",
    links: [{ label: "Returns and refunds", href: "/returns" }],
  },
  {
    id: "safety",
    keywords: ["safe", "scam", "scammer", "scammers", "legit", "legitimate", "fraud", "trust", "trusted", "secure", "is this site real", "are you real"],
    answer: () =>
      "Payments go through Paystack, so we never see your card details. We review every seller's product and price before it goes live, and wrong, faulty or damaged items are covered for 3 days after delivery. Always pay on this site, never straight to a seller.",
    links: [{ label: "About us", href: "/about" }, { label: "Returns and refunds", href: "/returns" }],
  },
  {
    id: "prices",
    keywords: ["price", "prices", "how much", "cost", "expensive", "cheap", "last price", "best price", "negotiate", "negotiable", "bargain", "reduce price", "reduce the price"],
    answer: () =>
      "The price on each product page is the price you pay, plus delivery. Prices are fixed, so they can't be negotiated. You can compare similar items in the shop, or look for deals on the Offers page.",
    links: [{ label: "Shop now", href: "/shop" }, { label: "View offers", href: "/offers" }],
  },
  {
    id: "cancel",
    keywords: ["cancel", "cancellation", "cancel order", "stop order", "change my mind order"],
    answer: () =>
      `You can cancel a paid order any time before the seller hands the item over for delivery, and you get a full refund. Call ${STORE_INFO.phoneDisplay} or WhatsApp ${STORE_INFO.whatsappDisplay} with your order code. Once the item has been handed over, it can no longer be cancelled.`,
    links: [{ label: "Returns and refunds", href: "/returns" }],
  },
  {
    id: "refund",
    keywords: ["where is my refund", "my refund", "refund status", "refund", "money back", "refunded", "refunds", "reimburse", "get my money", "bank account", "add account"],
    answer: () =>
      "Refunds are paid to the bank account you add on the Track Order page, within 24 hours of the refund being approved. Add your bank account using your order code and phone number. Without it we can't pay the refund.",
    links: [{ label: "Track my order", href: "/track" }, { label: "Returns and refunds", href: "/returns" }],
  },
  {
    id: "return-exchange",
    keywords: ["return", "returns", "exchange", "swap", "wrong size", "wrong item", "wrong colour", "wrong color", "faulty", "damaged", "defective", "broken", "bad item"],
    answer: () =>
      `You can ask for an exchange or report a wrong, faulty or damaged item within 3 days of delivery. Exchange items must be unworn and unaltered, and the size or colour you want must be in stock. Wrong, faulty or damaged items are covered, and we pay for the return delivery. Changes of mind are not refunded. Call ${STORE_INFO.phoneDisplay} or WhatsApp ${STORE_INFO.whatsappDisplay} with your order code and a photo of the item.`,
    links: [{ label: "Returns and refunds", href: "/returns" }, WHATSAPP_LINK],
  },
  {
    id: "confirm-receipt",
    keywords: ["confirm", "confirmation", "received button", "tap received", "auto close", "order closed"],
    answer: () =>
      "Once your items arrive, open your order on the Track Order page and tap Received. If you don't confirm, the order closes automatically three days after delivery. Please check your items before you confirm.",
    links: [{ label: "Track my order", href: "/track" }],
  },
  {
    id: "categories",
    keywords: ["products", "product", "categories", "category", "catalogue", "catalog", "available", "availability", "women", "womens", "men", "mens", "shoes", "bags", "accessories", "dresses", "clothes"],
    answer: () =>
      `We sell ${CATEGORIES.map((c) => c.name).join(", ")}. Browse the shop to see what's in stock.`,
    links: [{ label: "Shop now", href: "/shop" }],
  },
  {
    id: "offers",
    keywords: ["discount", "discounts", "promo", "promotion", "promotions", "coupon", "code", "sale", "offer", "offers", "deal", "deals"],
    answer: () =>
      "You can see current offers and deals on the Offers page. For a discount or promo code that isn't listed there, WhatsApp us and we'll check for you.",
    links: [{ label: "View offers", href: "/offers" }, WHATSAPP_LINK],
  },
  {
    id: "referrals",
    keywords: ["refer", "referral", "referrals", "refer a friend", "referral code", "invite", "invite a friend", "wallet", "wallet balance", "earn", "reward"],
    answer: () =>
      `Open Refer & Earn on your account page to get your code and link. When a new friend joins with it and receives an order worth ${naira(DEFAULT_MIN_ORDER_KOBO)} or more, you earn ${naira(DEFAULT_REWARD_KOBO)} in your wallet. You can use your wallet at checkout, but it cannot be withdrawn.`,
    links: [{ label: "Refer & Earn", href: "/account?tab=refer" }],
  },
  {
    id: "sellers",
    keywords: ["become seller", "sell on", "sell with you", "list my products", "vendor", "partner", "apply", "rider", "ride", "collection officer", "work with you", "join"],
    answer: () =>
      "Want to sell with us, or work with us as a rider or collection officer? Read our note to partners on the About page, then message us on WhatsApp.",
    links: [{ label: "Note to partners", href: "/about#partners" }, WHATSAPP_LINK],
  },
  {
    id: "account",
    keywords: ["account", "login", "log in", "sign in", "signin", "signup", "sign up", "register", "password", "forgot password", "create account", "my account"],
    answer: () =>
      "Sign in from the account icon at the top of the page. Your order history is available on your account page. If you can't sign in, WhatsApp us and we'll help.",
    links: [{ label: "My account", href: "/account" }],
  },
  {
    id: "privacy",
    keywords: ["privacy", "data", "personal information", "personal data", "my data", "gdpr", "ndpr", "cookies"],
    answer: () => "You can read how we handle your personal information on the Privacy page.",
    links: [{ label: "Privacy policy", href: "/privacy" }],
  },
  {
    id: "terms",
    keywords: ["terms", "terms of use", "conditions", "policy", "policies", "rules", "agreement", "legal"],
    answer: () => "You can read our Terms of Use on the Terms page. Our Returns and refunds policy is linked there too.",
    links: [{ label: "Terms of use", href: "/terms" }, { label: "Returns and refunds", href: "/returns" }],
  },
  {
    id: "delivery-fee",
    keywords: [
      "delivery fee", "delivery fees", "delivery cost", "delivery price", "delivery charge", "shipping fee", "shipping cost",
      "how much delivery", "how much is delivery", "how much to deliver", "cost of delivery", "price of delivery",
      "from lagos to", "from enugu to", "to my state", "how much to my", "fee", "charges",
    ],
    answer: () =>
      `Delivery is ${naira(FALLBACK_DEFAULTS.sameStateKobo)} when every item is sold from your own state, and ${naira(FALLBACK_DEFAULTS.otherStateKobo)} when items come from another state. Some states have their own fee, so the exact amount is shown before you pay.`,
    links: [{ label: "Shop now", href: "/shop" }],
  },
  {
    id: "stock",
    keywords: ["out of stock", "is it in stock", "is this in stock", "in stock", "restock", "restocked", "back in stock", "sold out", "stock levels", "when will it be back", "not available", "unavailable", "available in", "stock"],
    answer: () =>
      "Stock changes often. Each size and colour has its own stock count, so a different size or colour may still be available. If an item is sold out, WhatsApp us and we'll tell you when it's restocked.",
    links: [WHATSAPP_LINK],
  },
  {
    id: "sizes-colours",
    keywords: ["size", "sizes", "size guide", "sizing", "fit", "what size", "colour", "colours", "color", "colors", "measurements", "too big", "too small", "which size", "size chart"],
    answer: () =>
      "Each product page lists its available sizes and colours. You can only select options that are in stock. For help choosing a size, WhatsApp us with the item name and your measurements.",
    links: [WHATSAPP_LINK],
  },
  {
    id: "likes",
    keywords: ["like", "likes", "wishlist", "wish list", "favourite", "favourites", "favorite", "favorites", "save item", "saved items", "save for later"],
    answer: () =>
      "Tap the heart on a product to save it. Saved items are kept on your account, so sign in first. You can see them on the Likes page.",
    links: [{ label: "My likes", href: "/likes" }, { label: "Sign in", href: "/account" }],
  },
  {
    id: "cart-checkout",
    keywords: ["cart", "basket", "add to cart", "remove item", "quantity", "checkout", "check out", "how to order", "how do i buy", "place order", "order online", "how do i order", "buy"],
    answer: () =>
      "Choose a size and colour on the product page and add it to your cart. Open the cart and tap checkout. You'll enter your delivery details, choose delivery or in-store pickup, and pay securely with Paystack.",
    links: [{ label: "Shop now", href: "/shop" }],
  },
  {
    id: "order-change",
    keywords: ["change address", "change delivery address", "wrong address", "update address", "edit order", "change my order", "wrong phone", "change phone number", "change number", "change details", "update my details"],
    answer: () =>
      `If your order hasn't been handed over for delivery yet, we can usually update the delivery details. Send us your order code and the new details on WhatsApp at ${STORE_INFO.whatsappDisplay}, or call ${STORE_INFO.phoneDisplay}.`,
    links: [WHATSAPP_LINK],
  },
  {
    id: "order-history",
    keywords: ["order history", "past orders", "previous orders", "all my orders", "orders list"],
    answer: () =>
      "Signed-in customers can see all their orders on the account page. Without an account, use the Track Order page with your order code and phone number.",
    links: [{ label: "My account", href: "/account" }, { label: "Track my order", href: "/track" }],
  },
  {
    id: "sold-by",
    keywords: ["independent seller", "sold by", "sold from", "which seller", "who sells", "who sold", "seller of", "from which state", "marketplace"],
    answer: () =>
      "Some products are sold by independent sellers. We collect payment, arrange delivery and pay each seller their share once the order is complete. Each product page names the seller and the state it is sold from.",
    links: [{ label: "Shop now", href: "/shop" }],
  },
  {
    id: "about",
    keywords: ["about", "about us", "who are you", "what is 9ja", "who owns", "company", "background", "history of"],
    answer: () =>
      `${STORE_INFO.name} is a Nigerian fashion marketplace. We started as a small business and now bring boutiques together, so you can compare styles and prices. We review every seller's product and price before it goes live.`,
    links: [{ label: "About us", href: "/about" }, { label: "Visit us", href: "/visit-us" }],
  },
  {
    id: "app",
    keywords: ["app", "mobile app", "install", "download", "add to home screen", "android", "iphone", "phone app"],
    answer: () =>
      "You don't need to download anything. Our site works in your phone's browser. To save it like an app, use your browser's Add to Home Screen option.",
    links: [{ label: "Shop now", href: "/shop" }],
  },
  {
    id: "custom-bulk",
    keywords: ["bulk", "wholesale", "gift card", "gift cards", "gift", "corporate", "custom order", "custom made", "tailor", "tailoring", "alteration", "alter", "alterations", "event order", "order for my"],
    answer: () =>
      `For bulk, corporate, custom or gift orders, and alterations, please WhatsApp our team at ${STORE_INFO.whatsappDisplay}. Tell us what you need and we'll reply.`,
    links: [WHATSAPP_LINK],
  },
  {
    id: "unsubscribe",
    keywords: ["unsubscribe", "unsubscribe from emails", "stop emails", "stop messages", "newsletter", "remove me", "promotional emails", "opt out"],
    answer: () =>
      "You can unsubscribe from our emails using the unsubscribe link at the bottom of any email we send.",
    links: [{ label: "Unsubscribe page", href: "/unsubscribe" }],
  },
];

/** Shown when nothing matches. Always points the customer to a person. */
export const FALLBACK_ANSWER = (): string =>
  "I'm not sure about that one. A support specialist can answer it. Tap Talk to a specialist below, or WhatsApp us.";

export const FALLBACK_LINKS: SupportLink[] = [WHATSAPP_LINK];

/** Quick-reply chips shown when the chat opens. */
export const QUICK_QUESTIONS = [
  "Where is my order?",
  "How do I return an item?",
  "How do refunds work?",
  "What are your opening hours?",
  "Do you deliver to my state?",
];
