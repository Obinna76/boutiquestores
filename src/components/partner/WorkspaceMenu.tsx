import { Bike, Hash, LogOut, MapPin, Store, Warehouse, type LucideIcon } from "lucide-react";
import { StatusBadge } from "@/components/partner/ui";
import { ShopBadge } from "@/components/sellers/ShopBadge";
import VerifiedBadge from "@/components/ui/VerifiedBadge";
import { WhatsAppIcon } from "@/components/ui/WhatsAppLink";

/** The picture beside each contact detail, by its label. */
const ROW_ICONS: Record<string, LucideIcon | typeof WhatsAppIcon> = {
  WhatsApp: WhatsAppIcon,
  State: MapPin,
  "Business address": Store,
  Vehicle: Bike,
  "Plate number": Hash,
  "Collection centre": Warehouse,
};

interface Props {
  name?: string;
  email?: string | null;
  status?: string;
  /** Label and value pairs. Empty ones are left out. */
  rows: [string, string | undefined][];
  /** The picture on the badge. Shops keep the hanger. */
  icon?: LucideIcon;
  error?: string | null;
  onSignOut: () => void;
}

/** What opens from a partner's picture in the top bar: who they are, their contact details and sign out. */
export function WorkspaceMenu({ name, email, status, rows, icon, error, onSignOut }: Props) {
  const shown = rows.filter(([, value]) => !!value);

  return (
    <div className="absolute left-0 mt-3 w-[min(19rem,calc(100vw-2rem))] overflow-hidden rounded-3xl border border-[#E9E5DC] bg-white text-left shadow-[0_16px_40px_rgba(17,17,17,0.16)]">
      <div className="flex flex-col items-center bg-brand px-5 pt-5 pb-4 text-center text-white">
        {name && <ShopBadge name={name} icon={icon} small className="ring-2 ring-[#F2D27E]" />}
        <p className="mt-3 flex max-w-full items-center gap-1.5 font-sans text-base font-extrabold">
          <span className="min-w-0 truncate capitalize">{name ?? "Your profile"}</span>
          {status === "approved" && <VerifiedBadge size={16} />}
        </p>
        {email && <p className="max-w-full truncate text-xs text-white/70">{email}</p>}
        {/* The tick already says approved. */}
        {status && status !== "approved" && (
          <span className="mt-2 rounded-full bg-white">
            <StatusBadge status={status} />
          </span>
        )}
      </div>

      {shown.length > 0 && (
        <dl className="divide-y divide-[#F0EDE7] px-4">
          {shown.map(([label, value]) => {
            const Icon = ROW_ICONS[label] ?? Store;
            return (
            <div key={label} className="flex items-center gap-3 py-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EFF6F2] text-[#0F7A56]">
                <Icon className="h-4 w-4" aria-hidden />
              </span>
              <div className="min-w-0">
                <dt className="text-[11px] font-medium text-[#6E6A63]">{label}</dt>
                <dd className={`text-sm font-semibold break-words text-[#111111] ${label === "Vehicle" ? "capitalize" : ""}`}>{value}</dd>
              </div>
            </div>
            );
          })}
        </dl>
      )}
      {error && <p className="px-4 py-3 text-sm text-rose-800">{error}</p>}

      <div className="border-t border-[#F0EDE7] p-3">
        <button
          type="button"
          onClick={onSignOut}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-rose-50 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700"
        >
          <LogOut className="h-4 w-4" aria-hidden />
          Sign out
        </button>
      </div>
    </div>
  );
}
