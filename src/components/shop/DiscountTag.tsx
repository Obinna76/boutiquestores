import type { DISCOUNT_TAG_COLORS } from "@/lib/utils/discount";

/**
 * Red-tag style ribbon: a rectangle with a pointed end and a hole, in the seller's colour.
 * Shows only "X% off".
 */
export function DiscountTag({
  percent,
  color,
  small = false,
  className = "",
}: {
  percent: number;
  color: (typeof DISCOUNT_TAG_COLORS)[number];
  /** Smaller tag for narrow cards. */
  small?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`relative inline-flex items-center whitespace-nowrap font-extrabold tracking-tight shadow-sm ${
        small ? "py-0.5 text-[9px] leading-3" : "py-1 text-xs"
      } ${className}`}
      style={{
        backgroundColor: color.bg,
        color: color.text,
        // Pointed end on the left, flat end on the right.
        clipPath: small
          ? "polygon(6px 0, 100% 0, 100% 100%, 6px 100%, 0 50%)"
          : "polygon(10px 0, 100% 0, 100% 100%, 10px 100%, 0 50%)",
        paddingLeft: small ? "9px" : "16px",
        paddingRight: small ? "5px" : "10px",
      }}
    >
      {percent}% off
    </span>
  );
}
