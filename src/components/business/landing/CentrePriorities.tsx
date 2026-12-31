import { Boxes, MessageCircle, Truck } from "lucide-react";

const PRIORITIES = [
  { icon: Boxes, title: "Goods at the counter", text: "Confirm what sellers have brought in, so buyers' orders keep moving." },
  { icon: Truck, title: "Parcels ready for the bus", text: "Hand over each destination's parcels on its travel day." },
  { icon: MessageCircle, title: "Goods still to come", text: "Message sellers on WhatsApp about orders they have not brought in yet." },
];

/** What a collection officer deals with first. The centre home page uses the same order. */
export function CentrePriorities() {
  return (
    <ol className="space-y-5 rounded-3xl border border-[#ECE8E1] bg-white p-6 sm:p-8">
      {PRIORITIES.map(({ icon: Icon, title, text }) => (
        <li key={title} className="flex items-start gap-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F1F7FE] text-[#1F5FA8]">
            <Icon className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h3 className="font-sans text-base font-bold text-[#111111]">{title}</h3>
            <p className="mt-1 text-sm text-[#4D4942]">{text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
