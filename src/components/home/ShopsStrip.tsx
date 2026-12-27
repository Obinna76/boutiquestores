import Image from "next/image";
import Link from "next/link";
import { listApprovedShops } from "@/lib/sellers/shops";

/**
 * Compact row of approved seller shops, shown just under the top navigation on every storefront page.
 * Renders nothing when there are no approved shops.
 */
export async function ShopsStrip() {
  const shops = await listApprovedShops();
  if (shops.length === 0) return null;

  return (
    <nav aria-label="Our sellers" className="bg-surface">
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-2.5 sm:px-6 lg:px-10">
        <p className="hidden shrink-0 text-[11px] font-semibold tracking-[0.18em] text-[#6E6A63] uppercase md:block">
          Our sellers
        </p>

        <ul className="flex min-w-0 flex-1 snap-x snap-mandatory gap-3 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {shops.map((shop) => (
            <li key={shop.id} className="snap-start shrink-0">
              <Link
                href={`/seller/${shop.slug}`}
                className="group flex items-center gap-2.5 rounded-full bg-[#F9D7E2] py-1 pr-4 pl-1 transition hover:bg-[#F4C2D3]"
              >
                <span className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full bg-[#EFEDE8]">
                  <Image
                    src={shop.imageUrl}
                    alt={shop.imageAlt || shop.name}
                    fill
                    sizes="32px"
                    className="object-cover transition duration-500 group-hover:scale-110"
                  />
                </span>
                <span className="whitespace-nowrap text-xs font-semibold text-[#5A1630]">{shop.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
