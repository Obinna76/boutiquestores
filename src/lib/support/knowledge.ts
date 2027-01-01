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
  /** Words that decide the topic when they appear together, in any order. */
  together?: string[][];
  /** Plain-text answer. Receives the current time so opening-hour answers stay live. */
  answer: (now: Date) => string;
  links?: SupportLink[];
  /** Set when the answer may not be enough, so a "Talk to a specialist" button is shown with it. */
  handoff?: boolean;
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
    keywords: [
      "thanks", "thank you", "thank", "appreciate", "ok thanks", "okay", "bye", "good night", "nice one", "i love this", "goodbye", "ok", "alright", "no thanks",
      "i appreciate",
    ],
    answer: () => "You're welcome. Is there anything else I can help you with?",
  },
  {
    id: "human",
    keywords: [
      "human", "agent", "real person", "speak to someone", "talk to someone", "customer care", "representative",
      "live chat", "specialist", "support agent", "support team", "live support", "customer service", "manager",
      "talk to a person", "speak to a person", "talk to human", "anybody there", "anyone there", "human being", "talk to somebody", "speak with someone",
      "complain to someone",
    ],
    answer: () =>
      "I'll pass you to our support team. You can also reach us on WhatsApp.",
    links: [WHATSAPP_LINK],
  },
  {
    id: "help",
    keywords: ["help", "help me", "need help", "assist", "question", "robot", "bot"],
    answer: () =>
      "I'm the store's automatic assistant. I can help with orders, payment, delivery, returns and refunds. Type your question, or talk to a person on our team.",
    handoff: true,
  },
  {
    id: "complaint",
    keywords: [
      "complaint", "complain", "complaints", "report", "rude", "useless", "rubbish", "nonsense", "bad service", "disappointed",
      "angry", "report seller", "report a seller", "seller is rude", "rider is rude", "report a rider",
    ],
    answer: () =>
      "I'm sorry about that. Please tell our team what happened, with your order code if you have one, so a person can look into it.",
    links: [WHATSAPP_LINK],
    handoff: true,
  },
  {
    id: "private-code",
    keywords: [
      "private code", "secret code", "delivery code", "code to rider", "code give rider", "give the rider", "give rider", "rider asking code",
      "rider is asking for a code", "rider asked for code", "rider wants code", "rider need code", "share my code", "give my code",
    ],
    together: [["rider", "code"], ["otp"], ["rider", "pin"], ["seller", "private", "code"]],
    answer: () =>
      "Never give your private code to a rider or anyone else. It is in your payment email, and you use it only on our website, after you have checked your items. If someone asks you for it, tell us.",
    links: [{ label: "Track my order", href: "/track" }, WHATSAPP_LINK],
    handoff: true,
  },
  {
    id: "pay-seller",
    keywords: [
      "pay the seller", "pay seller", "seller asked me to pay", "pay to his account", "pay to her account", "pay into his account",
      "pay into her account", "pay seller directly", "seller account number", "send money to seller", "transfer to seller",
      "transfer to the rider", "rider asked me to pay", "pay the rider", "pay rider", "seller wants me to pay",
    ],
    together: [
      ["seller", "account", "number"], ["seller", "his", "account"], ["seller", "her", "account"], ["seller", "transfer"], ["seller", "pay", "me"],
      ["pay", "into", "account"], ["pay", "seller", "directly"],
      ["rider", "pay"], ["rider", "money"], ["rider", "cash"], ["seller", "cash"], ["seller", "money"], ["rider", "transfer"],
    ],
    answer: () =>
      "Please don't pay a seller or rider directly. Pay only at checkout on this site, through Paystack. We can't protect money sent any other way. If someone asked you to do this, tell our team who it was.",
    links: [WHATSAPP_LINK],
    handoff: true,
  },
  {
    id: "payment-problem",
    keywords: [
      "debited", "debit", "deducted", "charged", "charged twice", "debited twice", "paid twice", "debited no order", "debited but no order",
      "money was deducted", "money deducted", "paid but no order", "paid but", "payment failed", "payment not working", "declined", "card was declined",
      "charged but", "deducted from my account", "money removed",
    ],
    together: [["paid", "no", "order"], ["paid", "seen", "order"], ["pay", "no", "see"], ["transfer", "pending"], ["transferred", "pending"], ["payment", "no", "email"], ["paying", "email"], ["payment", "pending"]],
    answer: () =>
      "Sorry about that. First check your email for a payment message from us, with an order code starting with OGB. If you were charged and have no order, or were charged twice, don't pay again. Send our team your payment receipt, name and phone number so we can check it.",
    links: [WHATSAPP_LINK],
    handoff: true,
  },
  {
    id: "receipt",
    keywords: ["receipt", "invoice", "proof of payment", "payment receipt", "get my receipt"],
    answer: () =>
      "We email you when your payment is confirmed, with your order code, items and total. Check your spam folder too. If you need another copy or an invoice, ask our team.",
    links: [WHATSAPP_LINK],
    handoff: true,
  },
  {
    id: "outside-nigeria",
    keywords: [
      "outside nigeria", "abroad", "overseas", "international", "ghana", "uk", "london", "usa", "america", "canada", "europe", "dubai",
      "cameroon", "togo", "kenya", "china", "benin republic", "south africa", "another country", "other countries", "deliver to ghana", "deliver to uk",
      "deliver to the uk", "deliver to usa", "deliver to canada", "deliver to london", "deliver outside nigeria", "deliver abroad", "ship outside nigeria",
    ],
    answer: () => "We don't deliver outside Nigeria. We deliver to every state in Nigeria.",
    links: [{ label: "Shop now", href: "/shop" }],
  },
  {
    id: "rider-contact",
    keywords: ["rider", "rider phone number", "rider phone", "rider number", "rider has not called", "rider not called", "call the rider", "who is my rider", "dispatch rider", "contact the rider"],
    answer: () =>
      "When your order is on its way, the Track Order page shows who is bringing it and how to reach them. If nobody has contacted you, send us your order code on WhatsApp.",
    links: [{ label: "Track my order", href: "/track" }, WHATSAPP_LINK],
  },
  {
    id: "receiving",
    keywords: [
      "not be home", "not at home", "wont be home", "not be around", "someone else receive", "someone else collect", "another person receive",
      "check item before", "check the item before", "open the package", "open package", "inspect", "check before accepting", "before accepting", "before i pay",
    ],
    answer: () =>
      "You pay online before delivery. When your order arrives, check your items before you tap Received on the tracking page. If you won't be there or someone else will receive it, tell us before it is sent out, with your order code.",
    links: [WHATSAPP_LINK],
    handoff: true,
  },
  {
    id: "original",
    keywords: [
      "original", "originals", "authentic", "genuine", "real or fake", "fake", "replica", "counterfeit", "is it original", "bags original",
      "shoes original", "clothes original",
    ],
    answer: () =>
      "Yes. Every item we sell is original, and that is our promise to you. If you think an item you received is not original, send us photos and your order code within 3 days of delivery. If we confirm it is fake, we refund you in full for that item.",
    links: [{ label: "Returns and refunds", href: "/returns" }, WHATSAPP_LINK],
  },
  {
    id: "new-items",
    keywords: [
      "okrika", "okirika", "fairly used", "second hand", "secondhand", "thrift", "bend down select", "brand new", "is it new", "are they new",
      "used clothes", "new or used", "clothes new", "tokunbo",
    ],
    answer: () => "Every item we sell is new. We don't allow okrika or fairly used items. If you receive one, tell us within 3 days of delivery.",
    links: [{ label: "Shop now", href: "/shop" }],
  },
  {
    id: "item-details",
    keywords: [
      "material", "fabric",
      "quality", "real pictures", "real picture", "more pictures", "video", "wash", "how do i wash", "video of the product",
    ],
    answer: () =>
      "The product page has the pictures and details we have for each item. If it doesn't answer your question, ask our team before you pay, and tell them the item's name.",
    links: [WHATSAPP_LINK],
    handoff: true,
  },
  {
    id: "not-sold",
    keywords: ["wig", "wigs", "hair", "perfume", "perfumes", "iphone", "phones", "laptop", "children", "kids", "baby", "makeup", "cream", "food", "furniture", "sell wigs", "sell perfume", "children clothes", "kids clothes", "baby clothes"],
    answer: () =>
      `Our main categories are ${CATEGORIES.map((c) => c.name).join(", ")}. Search the shop for the item, and if it isn't there, ask our team.`,
    links: [{ label: "Shop now", href: "/shop" }, WHATSAPP_LINK],
    handoff: true,
  },
  {
    id: "site-problem",
    keywords: [
      "website not working", "site not working", "page not loading", "not loading", "not working", "checkout not working", "error", "website down",
      "site is down", "cant add to cart", "cannot add to cart", "cant checkout", "cant check out", "page is blank", "slow", "button not working", "promo code not working",
    ],
    answer: () =>
      "Sorry about that. Refresh the page and check your internet connection, or try another browser. If it still doesn't work, tell our team which page it was and what you saw.",
    links: [WHATSAPP_LINK],
    handoff: true,
  },
  {
    id: "social",
    keywords: ["instagram", "facebook", "tiktok", "twitter", "social media", "facebook page", "instagram page", "your handle"],
    answer: () => "We're on TikTok at @ogobestboutique. For help with an order, chat here or on WhatsApp.",
    links: [{ label: "TikTok", href: "https://www.tiktok.com/@ogobestboutique" }, WHATSAPP_LINK],
  },
  {
    id: "reviews",
    keywords: ["review", "reviews", "rate", "rating", "feedback", "leave a review", "rate my order", "suggestion"],
    answer: () => "We'd love to hear how it went. Send your feedback to our team on WhatsApp, with your order code if you have one.",
    links: [WHATSAPP_LINK],
  },
  {
    id: "hours",
    keywords: [
      "opening", "close", "closing", "hours", "what time", "sunday", "saturday", "open today", "weekend", "business hours",
      "una dey open", "holiday", "public holiday", "new year", "christmas", "are you open", "are you closed",
      "open tomorrow", "open now", "you open", "open on", "open",
    ],
    answer: (now) => {
      const status = isOpenAt(now) ? "We are open now." : "We are closed right now.";
      return `${STORE_INFO.hours.summary}. ${status} On a public holiday, please WhatsApp us before you visit.`;
    },
  },
  {
    id: "location",
    keywords: [
      "address", "location", "located", "branch", "store", "shop address", "directions", "visit", "store in lagos",
      "store in enugu", "shop in lagos", "shop in enugu", "branch in lagos", "branch in enugu", "where is your store",
      "alaba", "ogbete", "where are you", "where in", "physical shop", "shop in abuja", "shop in", "physical store", "where is your shop", "come to your shop",
      "where is your office", "office",
    ],
    answer: () =>
      `Our head office is at Alaba Market, Lagos. We also have a branch at Ogbete Main Market, Enugu. Both are wheelchair-friendly. Our hours are ${STORE_INFO.hours.summary.toLowerCase()}.`,
    links: [{ label: "Visit us", href: "/visit-us" }],
  },
  {
    id: "contact",
    keywords: [
      "contact", "phone", "call", "number", "whatsapp", "support number", "phone number", "email", "email address",
      "support email", "mail", "call me", "call you", "reach you", "contact you", "give me your number",
    ],
    answer: () =>
      `Call us on ${STORE_INFO.phoneDisplay} or message us on WhatsApp at ${STORE_INFO.whatsappDisplay}. You can also email ${SUPPORT_EMAIL}.`,
    links: [WHATSAPP_LINK],
  },
  {
    id: "track-order",
    keywords: [
      "track order", "track my order", "order status", "tracking", "track", "order code", "where my order",
      "how far my order", "order update", "order status update", "where is my package", "lost my order code",
      "forgot my order code", "when will my order arrive", "order arrive", "order is late", "when will my order come", "where my goods",
      "where are my goods", "where is my item", "track without order code", "where is my order",
    ],
    answer: () =>
      "To see where your order is, open the Track Order page and enter your order code and the phone number you used at checkout. Your order code starts with OGB and is in your payment email. If you can't find it, WhatsApp us.",
    links: [{ label: "Track my order", href: "/track" }, WHATSAPP_LINK],
  },
  {
    id: "delivery",
    keywords: [
      "deliver", "delivery", "ship", "shipping", "dispatch", "send", "states", "interstate", "how long",
      "when will it arrive", "delivery time", "how far do you deliver",
      "same day delivery", "get it today", "get it tomorrow", "how long does delivery take", "deliver for",
    ],
    answer: () =>
      "We deliver to every state in Nigeria, but not outside Nigeria. The delivery fee depends on the state you are sending to, and it is shown before you pay. Sellers hand items over for delivery within 48 hours of your payment. Once your order is delivered, tap Received on the tracking page.",
    links: [{ label: "Track my order", href: "/track" }],
  },
  {
    id: "not-received",
    keywords: [
      "not arrived", "has not arrived", "hasnt arrived", "not received", "havent received", "haven't received",
      "didnt receive", "didn't receive", "missing item", "never came", "not delivered", "still not", "never see my order", "package has not come", "order has not come", "has not come", "not come", "delivered yet",
      "not seen my order", "not seen it", "have not seen", "havent seen", "says delivered", "marked delivered",
      "goods never reach", "never reach", "never arrive", "never come", "not reached me", "not reach me", "missing",
    ],
    answer: () =>
      `Sorry about that. Check your order on the Track Order page first. If it still hasn't arrived, WhatsApp us at ${STORE_INFO.whatsappDisplay} with your order code. If it says delivered but you don't have it, tell us within 3 days and don't tap Received.`,
    links: [{ label: "Track my order", href: "/track" }, WHATSAPP_LINK],
  },
  {
    id: "pickup",
    keywords: [
      "pickup", "pick up", "collect", "collection", "in store", "instore", "in-store", "collect in person",
      "collection centre", "collection center", "pick up my order", "pick up at",
    ],
    answer: () =>
      `You can shop and collect in person at our stores in Lagos (Alaba Market) and Enugu (Ogbete Main Market), during opening hours. ${STORE_INFO.hours.summary}. Message us on WhatsApp to confirm your pickup.`,
    links: [WHATSAPP_LINK],
  },
  {
    id: "payment",
    keywords: [
      "pay", "payment", "paystack", "card", "transfer", "paid", "checkout", "opay", "mastercard", "visa", "palmpay", "ussd", "bank transfer",
      "installment", "installments", "pay small small", "pay half", "dollar", "dollars", "what payment", "card declined",
    ],
    answer: () =>
      "You pay the full amount online through Paystack, in naira. Its payment page shows the ways you can pay. Your order is confirmed once the payment is verified. If one way doesn't work, try another or WhatsApp us.",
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
    keywords: [
      "safe", "scam", "scam me", "419", "fraudsters", "scammer", "scammers", "legit", "legitimate", "fraud", "trust", "trusted", "secure",
      "is this site real", "card safe", "are you real",
    ],
    answer: () =>
      "Payments go through Paystack, so we never see your card details. We review every seller's product and price before it goes live, and wrong, faulty or damaged items are covered for 3 days after delivery. Always pay on this site, never straight to a seller.",
    links: [{ label: "About us", href: "/about" }, { label: "Returns and refunds", href: "/returns" }],
  },
  {
    id: "prices",
    keywords: ["price", "prices", "how much", "cost", "expensive", "cheap", "last price", "best price", "negotiate", "negotiable", "bargain", "reduce price", "reduce it", "costly", "cheaper", "reduce the price"],
    answer: () =>
      "The price on each product page is the price you pay, plus delivery. Prices are fixed, so they can't be negotiated. You can compare similar items in the shop, or look for deals on the Offers page.",
    links: [{ label: "Shop now", href: "/shop" }, { label: "View offers", href: "/offers" }],
  },
  {
    id: "cancel",
    keywords: [
      "cancel", "cancellation", "cancel order", "stop order", "change my mind order", "changed my mind", "change my mind", "ordered by mistake",
      "order by mistake", "mistake",
    ],
    answer: () =>
      `You can cancel a paid order any time before the seller hands the item over for delivery, and you get a full refund. Call ${STORE_INFO.phoneDisplay} or WhatsApp ${STORE_INFO.whatsappDisplay} with your order code. Once the item has been handed over, it can no longer be cancelled.`,
    links: [{ label: "Returns and refunds", href: "/returns" }],
  },
  {
    id: "refund",
    keywords: ["where is my refund", "my refund", "refund has not come", "refund take", "refund not come", "refund status", "refund", "money back", "refunded", "refunds", "reimburse", "get my money", "bank account", "add account"],
    together: [["refund", "not"]],
    answer: () =>
      "Refunds are paid to the bank account you add on the Track Order page, within 24 hours of the refund being approved. Add your bank account using your order code and phone number. Without it we can't pay the refund.",
    links: [{ label: "Track my order", href: "/track" }, { label: "Returns and refunds", href: "/returns" }],
  },
  {
    id: "return-exchange",
    keywords: [
      "return", "returns", "exchange", "swap", "wrong size", "wrong item", "wrong colour", "wrong color", "faulty",
      "damaged", "defective", "broken", "bad item", "does not fit", "doesnt fit", "not fit me", "not my size", "too tight",
      "wrong thing", "not what i ordered", "spoilt", "spoiled", "has a hole", "stained", "different colour", "different color", "different item", "different from", "torn", "tear",
      "how many days to return", "days to return", "pays for return", "return delivery", "exchange for", "dont like it",
      "not like it", "no like am", "i no like", "want to return", "wan return",
    ],
    answer: () =>
      `You can ask for an exchange or report a wrong, faulty or damaged item within 3 days of delivery. Exchange items must be unworn and unaltered, and the size or colour you want must be in stock. Wrong, faulty or damaged items are covered, and we pay for the return delivery. For an exchange, you pay to send the item back. Changes of mind are not refunded. Call ${STORE_INFO.phoneDisplay} or WhatsApp ${STORE_INFO.whatsappDisplay} with your order code and a photo of the item.`,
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
    keywords: [
      "products", "product", "categories", "category", "catalogue", "catalog", "available", "availability", "women",
      "womens", "men", "mens", "shoes", "bags", "accessories", "dresses", "clothes", "gown", "gowns", "shirt", "shirts",
      "trouser", "trousers", "jeans", "skirt", "skirts", "suit", "suits", "heels", "sneakers", "slippers", "sandals",
      "handbag", "watches", "jewelry", "jewellery", "necklace", "sunglasses", "glasses", "cap", "caps", "hat", "belt",
      "belts", "underwear", "boxers", "nightwear", "pyjamas", "native", "ankara", "senator", "agbada", "lace", "aso ebi",
      "do you sell", "what do you sell", "blue", "red", "black", "white", "green", "dress available", "what can i buy", "una dey sell",
    ],
    answer: () =>
      `We sell ${CATEGORIES.map((c) => c.name).join(", ")}. Accessories include watches, jewelry, sunglasses, caps and belts. Search the shop to see what's in stock today.`,
    links: [{ label: "Shop now", href: "/shop" }],
  },
  {
    id: "offers",
    keywords: [
      "discount", "discounts", "promo", "promotion", "promotions", "coupon", "sale", "offer", "offers", "deal", "deals",
      "discount code", "coupon code", "promo code", "next sale",
    ],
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
    keywords: [
      "become seller", "sell on", "sell with you", "list my products", "vendor", "partner", "collection officer",
      "work with you", "join", "become a rider", "be a rider", "become a seller", "sell my", "sell my clothes",
      "sell my products", "charge sellers", "riders earn", "sellers get paid", "sell on your site", "sell on your website", "job", "jobs", "hiring",
      "vacancy", "work for you", "employment", "apply",
    ],
    answer: () =>
      "Want to sell with us, or work with us as a rider or collection officer? Read our note to partners on the About page, then message us on WhatsApp.",
    links: [{ label: "Note to partners", href: "/about#partners" }, WHATSAPP_LINK],
  },
  {
    id: "account",
    keywords: [
      "account", "login", "log in", "sign in", "signin", "signup", "sign up", "register", "password", "forgot password",
      "create account", "my account", "delete my account", "delete account", "change my email", "change email",
      "change my name", "change name", "verification email", "verify my email", "without account", "need an account",
      "cant log in", "password not working", "reset link", "reset password",
    ],
    answer: () =>
      `You can order without an account. To sign in or create one, use the account icon at the top of the page. If you forgot your password, tap Forgot password there. You can change your name on your account page. To change your email or delete your account, email ${SUPPORT_EMAIL}.`,
    links: [{ label: "My account", href: "/account" }],
  },
  {
    id: "privacy",
    keywords: [
      "privacy", "data", "personal information", "personal data", "my data", "gdpr", "ndpr", "cookies", "delete my data",
    ],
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
      "delivery fee", "delivery fees", "delivery cost", "delivery price", "delivery charge", "shipping fee",
      "shipping cost", "how much delivery", "how much is delivery", "how much to deliver", "cost of delivery",
      "price of delivery", "from lagos to", "from enugu to", "to my state", "how much to my", "fee", "charges",
      "free delivery", "delivery free", "how much be delivery", "how much shipping", "how much to send", "delivery to my state cost",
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
    keywords: [
      "size", "sizes", "size guide", "sizing", "fit", "what size", "colour", "colours", "color", "colors", "measurements",
      "too big", "too small", "which size", "size chart", "xl", "xxl", "xxxl", "small size", "large size",
    ],
    answer: () =>
      "Each product page lists its available sizes and colours. You can only select options that are in stock. For help choosing a size, WhatsApp us with the item name and your measurements.",
    links: [WHATSAPP_LINK],
  },
  {
    id: "likes",
    keywords: [
      "likes", "wishlist", "wish list", "favourite", "favourites", "favorite", "favorites", "save item", "saved items",
      "save for later", "save an item", "like button",
    ],
    answer: () =>
      "Tap the heart on a product to save it. Saved items are kept on your account, so sign in first. You can see them on the Likes page.",
    links: [{ label: "My likes", href: "/likes" }, { label: "Sign in", href: "/account" }],
  },
  {
    id: "cart-checkout",
    keywords: [
      "cart", "basket", "add to cart", "remove item", "quantity", "how to order", "how do i buy", "place order",
      "order online", "how do i order", "buy", "how to buy", "how can i buy", "how can i order", "how do i place",
      "minimum order", "order more than one", "more than one", "wan buy", "empty cart", "checkout",
    ],
    answer: () =>
      "Choose a size and colour on the product page and add it to your cart. Open the cart and tap checkout. You'll enter your delivery details, choose delivery or in-store pickup, and pay securely with Paystack.",
    links: [{ label: "Shop now", href: "/shop" }],
  },
  {
    id: "order-change",
    keywords: [
      "change address", "change delivery address", "wrong address", "update address", "edit order", "change my order",
      "wrong phone", "change phone number", "change number", "change details", "update my details", "change my address",
      "add another item", "add item to my order", "typed the wrong phone", "typed wrong number", "wrong number",
    ],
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
    keywords: [
      "independent seller", "sold by", "sold from", "which seller", "who sells", "who sold", "seller of",
      "from which state", "what state is the seller", "where is the seller", "marketplace", "verified", "are sellers verified", "seller verified",
    ],
    answer: () =>
      "Some products are sold by independent sellers. We collect payment, arrange delivery and pay each seller their share once the order is complete. Each product page names the seller and the state it is sold from.",
    links: [{ label: "Shop now", href: "/shop" }],
  },
  {
    id: "about",
    keywords: [
      "about", "about us", "who are you", "what is 9ja", "who owns", "company", "background", "history of",
      "what is your name",
    ],
    answer: () =>
      `${STORE_INFO.name} is a Nigerian fashion marketplace. We started as a small business and now bring boutiques together, so you can compare styles and prices. We review every seller's product and price before it goes live.`,
    links: [{ label: "About us", href: "/about" }, { label: "Visit us", href: "/visit-us" }],
  },
  {
    id: "app",
    keywords: [
      "app", "mobile app", "install", "download", "add to home screen", "android", "phone app", "iphone app", "on iphone",
    ],
    answer: () =>
      "You don't need to download anything. Our site works in your phone's browser. To save it like an app, use your browser's Add to Home Screen option.",
    links: [{ label: "Shop now", href: "/shop" }],
  },
  {
    id: "custom-bulk",
    keywords: [
      "bulk", "wholesale", "gift card", "gift cards", "gift", "corporate", "custom order", "custom made", "tailor",
      "tailoring", "alteration", "alter", "alterations", "event order", "order for my", "sell in bulk", "buy in bulk",
      "sew", "gift wrap",
    ],
    answer: () =>
      `For bulk, corporate, custom or gift orders, and alterations, please WhatsApp our team at ${STORE_INFO.whatsappDisplay}. Tell us what you need and we'll reply.`,
    links: [WHATSAPP_LINK],
  },
  {
    id: "unsubscribe",
    keywords: ["unsubscribe", "unsubscribe from emails", "stop emails", "stop messages", "stop sending me emails", "newsletter", "remove me", "promotional emails", "opt out"],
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
