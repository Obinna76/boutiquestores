import type { DISCOUNT_TAG_COLORS } from "@/lib/utils/discount";

/**
 * Red-tag style ribbon: a rectangle with a pointed end and a hole, in the seller's colour.
 * Shows only "X% off".
 */
export function DiscountTag({
  percent,
  color,
  className = "",
}: {
  percent: number;
  color: (typeof DISCOUNT_TAG_COLORS)[number];
  className?: string;
}) {
  return (
    <span
      className={`relative inline-flex items-center whitespace-nowrap py-1 text-xs font-extrabold tracking-tight shadow-sm ${className}`}
      style={{
        backgroundColor: color.bg,
        color: color.text,
        // Pointed end on the left, flat end on the right.
        clipPath: "polygon(10px 0, 100% 0, 100% 100%, 10px 100%, 0 50%)",
        paddingLeft: "16px",
        paddingRight: "10px",
      }}
    >
      {percent}% off
    </span>
  );
}
