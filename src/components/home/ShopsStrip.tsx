import Image from "next/image";
import Link from "next/link";
import VerifiedBadge from "@/components/ui/VerifiedBadge";
import { listApprovedShops } from "@/lib/sellers/shops";

/**
 * Compact row of approved seller shops, shown just under the top navigation on every storefront page.
 * Renders nothing when there are no approved shops.
 */
export async function ShopsStrip() {
  const shops = await listApprovedShops();
  if (shops.length === 0) return null;

  return (
    <nav aria-label="Our sellers" className="bg-surface py-3 sm:py-2.5">
      <div className="mx-auto flex max-w-7xl items-center gap-4 pl-4 sm:px-6 lg:px-10">
        <p className="hidden shrink-0 text-sm font-semibold text-[#5D5952] md:block">
          Our sellers
        </p>

        {/* Bleeds to the right screen edge on phones so the next pill is visibly cut off, which signals scrolling. */}
        <ul className="flex min-w-0 flex-1 gap-2 overflow-x-auto overscroll-x-contain pr-4 pb-0.5 sm:gap-3 sm:pr-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {shops.map((shop) => (
            <li key={shop.id} className="shrink-0">
              <Link
                href={`/seller/${shop.slug}`}
                className="group flex max-w-[12rem] items-center gap-2 rounded-full bg-[#F9D7E2] py-1 pr-3 pl-1 transition hover:bg-[#F4C2D3] sm:gap-2.5 sm:pr-4"
              >
                <span className="relative h-7 w-7 shrink-0 overflow-hidden rounded-full bg-[#EFEDE8] sm:h-8 sm:w-8">
                  <Image
                    src={shop.imageUrl}
                    alt={shop.imageAlt || shop.name}
                    fill
                    sizes="32px"
                    className="object-cover transition duration-500 group-hover:scale-110"
                  />
                </span>
                <span className="min-w-0 truncate text-[11px] font-semibold text-[#5A1630] sm:text-xs">{shop.name}</span>
                <VerifiedBadge size={14} className="-ml-1" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
