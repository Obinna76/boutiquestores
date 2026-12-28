import { MapPinned, ShieldCheck, Store, Truck } from "lucide-react";

// Keep these in step with what checkout offers: delivery only, paid through Paystack.
const TRUST_ITEMS = [
  {
    icon: Truck,
    title: "Delivery to every state",
    subtitle: "You see the fee before you pay",
    tone: "bg-[#EFFAF5] text-[#0B5A40]",
  },
  {
    icon: ShieldCheck,
    title: "Secure payment",
    subtitle: "Card, bank transfer or USSD on Paystack",
    tone: "bg-[#F1F7FE] text-[#184F90]",
  },
  {
    icon: MapPinned,
    title: "Order tracking",
    subtitle: "Follow your order until it arrives",
    tone: "bg-[#F6F4FD] text-[#46308F]",
  },
  {
    icon: Store,
    title: "Visit our shops",
    subtitle: "Lagos and Enugu, Mon–Sat, 8 AM–4 PM",
    tone: "bg-[#FFF9EA] text-[#6B4300]",
  },
];

export function TrustStrip() {
  return (
    <section aria-label="Why shop with us" className="bg-surface pt-2 pb-10">
      <ul className="mx-auto grid max-w-7xl grid-cols-2 gap-3 px-4 sm:gap-4 sm:px-6 lg:grid-cols-4 lg:px-10">
        {TRUST_ITEMS.map(({ icon: Icon, title, subtitle, tone }) => (
          <li key={title} className={`rounded-2xl p-4 sm:p-5 ${tone}`}>
            <Icon className="h-6 w-6" aria-hidden />
            <p className="mt-3 font-sans text-sm font-bold text-[#111111] sm:text-base">{title}</p>
            <p className="mt-1 text-xs text-[#5D5952] sm:text-sm">{subtitle}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
