export interface LandingContent {
  eyebrow: string;
  title: string;
  intro: string;
  image: string;
  imageAlt: string;
  businessType: "rider" | "collection officer";
  perks: { title: string; text: string }[];
  steps: { title: string; text: string }[];
  prepare: string[];
  /** Optional plain-language rules shown in their own panel. */
  rules?: string[];
  whatsappMessage: string;
}

export const RIDE_LANDING: LandingContent = {
  eyebrow: "Ride with 9ja Boutique Stores",
  title: "All you need is a bike.",
  intro: "Sign up, get approved, and accept deliveries in your state. We bring the orders to the app; you bring the ride.",
  image: "/images/rider_landing.png",
  imageAlt: "A smiling rider on a motorcycle checking a delivery on his phone",
  businessType: "rider",
  perks: [
    { title: "Work all day", text: "Accept as many deliveries as are waiting in your state, when you are free to ride." },
    { title: "Paid after each delivery", text: "Your share goes to your bank account once the buyer confirms receipt, or 3 days after delivery." },
    { title: "Shared fees", text: "If two riders take the same order, the delivery fee is split between them." },
    { title: "Deliveries in the app", text: "Every delivery waiting in your state shows in the app. You do not have to find customers." },
  ],
  steps: [
    { title: "Register with your bike", text: "Add your state, vehicle, a live selfie and your bank account." },
    { title: "Get approved", text: "Our team reviews your application before you take any delivery." },
    { title: "Accept a delivery", text: "Pick an offer from the list in your state and collect the parcel." },
    { title: "Deliver and mark it done", text: "Hand the parcel over and mark it delivered in the app." },
    { title: "Get paid", text: "Your share is paid to your bank account after the delivery is complete." },
  ],
  prepare: [
    "Your bike or vehicle, and its plate number if you have one",
    "A phone with WhatsApp",
    "The state you ride in",
    "A bank account in your name, for payouts",
    "A live selfie for identity checks",
  ],
  rules: [
    "Payment is made by 9ja Boutique Stores once a delivery is complete.",
    "Payouts to a new or changed bank account wait 24 hours.",
  ],
  whatsappMessage: "Hello, I want to ride with 9ja Boutique Stores.",
};

export const COLLECT_LANDING: LandingContent = {
  eyebrow: "Run your state's collection centre",
  title: "Keep your state's parcels moving.",
  intro: "Apply to run the collection centre for your state. Sellers bring their goods in, riders collect them, and you keep every parcel on track.",
  image: "/images/collection_landing.png",
  imageAlt: "A collection officer holding a parcel in a neat parcel room",
  businessType: "collection officer",
  perks: [
    { title: "One centre for your state", text: "You run the centre for the state you apply for, and you see its own list of goods." },
    { title: "Check goods in", text: "Mark seller goods as collected at your centre so they can be handed on." },
    { title: "Hand buckets to riders", text: "Give each rider their bucket of parcels for the day's deliveries." },
    { title: "See what is waiting", text: "Your centre page lists goods still awaiting collection and orders not yet done." },
  ],
  steps: [
    { title: "Apply for your state", text: "Give your details and the state whose centre you will run." },
    { title: "Get approved", text: "Our team reviews your application and confirms your state." },
    { title: "Open your centre", text: "Your centre page shows the goods and orders for your state." },
    { title: "Check goods in", text: "Record each seller's goods when they arrive at your centre." },
    { title: "Hand over to riders", text: "Give each rider their bucket on delivery days." },
  ],
  prepare: [
    "The state you will run the centre for",
    "A phone with WhatsApp",
    "A live selfie for identity checks",
    "Your bank account details, for your records",
  ],
  whatsappMessage: "Hello, I want to run a collection centre with 9ja Boutique Stores.",
};
