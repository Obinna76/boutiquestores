import type { DotTone } from "@/lib/tracking/order-tone";

const DOT_CLASS: Record<DotTone, { color: string; pulses: boolean }> = {
  active: { color: "bg-lime", pulses: true },
  ready: { color: "bg-lime", pulses: false },
  waiting: { color: "bg-[#FACC15]", pulses: true },
  idle: { color: "bg-lime", pulses: false },
  failed: { color: "bg-[#F87171]", pulses: false },
};

/** Status dot for the green tracking cards. It pulses while the order is moving or waiting for payment. */
export function StatusDot({ tone }: { tone: DotTone }) {
  const { color, pulses } = DOT_CLASS[tone];
  return (
    <span aria-hidden className="relative flex h-2.5 w-2.5 shrink-0">
      {pulses && <span className={`absolute inline-flex h-full w-full rounded-full opacity-75 motion-safe:animate-ping ${color}`} />}
      <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${color}`} />
    </span>
  );
}
