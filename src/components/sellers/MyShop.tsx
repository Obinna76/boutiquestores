"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ChevronRight, Heart, Pin, Plus, Search, Shirt, Store } from "lucide-react";
import { BusinessAuthCard } from "@/components/partner/BusinessAuthCard";
import { LoadProblem, MessagePanel, Pill, WorkspaceSkeleton, primaryButton, type PillTone } from "@/components/partner/workspace";
import { PinnedRow } from "@/components/sellers/PinnedRow";
import { ShopLinkShare } from "@/components/sellers/ShopLinkShare";
import { StockSheet } from "@/components/sellers/StockSheet";
import { optimizedImageUrl } from "@/lib/cloudinary/image";
import { fetchMySeller, fetchSellerOrders, fetchSellerProducts, updateMyPins } from "@/lib/sellers/client";
import { MAX_PINNED } from "@/lib/sellers/schema";
import { runWithFeedback, showError } from "@/lib/store/feedback-store";
import { buildShelf, type Shelf, type ShelfItem } from "@/lib/sellers/inventory";
import { useAccountStore } from "@/lib/store/account-store";
import { formatNaira } from "@/lib/utils/currency";
import { DiscountTag } from "@/components/shop/DiscountTag";
import { getUniqueColors } from "@/lib/utils/catalog";
import { productDiscount } from "@/lib/utils/discount";
import { formatCompactCount } from "@/lib/utils/format-count";
import type { Product, Seller } from "@/types/store";
import type { SellerOrderView } from "@/lib/sellers/seller-orders";

type Filter = "all" | "in" | "low" | "out";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

interface ShopData {
  seller: Seller | null;
  products: Product[];
  orders: SellerOrderView[];
}

/** The seller's shop as they would walk through it: what is on the shelves, what it is worth and what has run out. */
export function MyShop() {
  const status = useAccountStore((s) => s.status);
  const [data, setData] = useState<ShopData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status !== "signed_in") return;
    let active = true;
    (async () => {
      const seller = await fetchMySeller();
      if (seller?.status !== "approved") return { seller, products: [], orders: [] };
      const [products, list] = await Promise.all([fetchSellerProducts(), fetchSellerOrders()]);
      return { seller, products, orders: list.orders };
    })()
      .then((loaded) => active && setData(loaded))
      .catch((err: unknown) => active && setError(err instanceof Error ? err.message : "Could not load your shop."));
    return () => {
      active = false;
    };
  }, [status]);

  if (status === "signed_out") return <BusinessAuthCard businessType="seller" />;
  if (error) return <LoadProblem message={error} />;
  if (!data) return <WorkspaceSkeleton label="Loading your shop" />;

  const { seller } = data;
  if (seller?.status !== "approved") {
    return (
      <MessagePanel icon={Store} title="Your shop is not open yet" text="Your shop shows here once your seller account is approved.">
        <Link href={seller ? "/sell" : "/sell/dashboard"} className={primaryButton}>
          {seller ? "View your application" : "Open your shop"}
        </Link>
      </MessagePanel>
    );
  }

  return (
    <Shop
      pinnedIds={seller.pinnedProductIds ?? []}
      onSellerSaved={(saved) => setData((prev) => (prev ? { ...prev, seller: saved } : prev))}
      products={data.products}
      orders={data.orders}
      onProductSaved={(saved) => setData((prev) => (prev ? { ...prev, products: prev.products.map((p) => (p.id === saved.id ? saved : p)) } : prev))}
    />
  );
}

interface ShopProps {
  products: Product[];
  orders: SellerOrderView[];
  pinnedIds: string[];
  onProductSaved: (product: Product) => void;
  onSellerSaved: (seller: Seller) => void;
}

function Shop({ products, orders, pinnedIds, onProductSaved, onSellerSaved }: ShopProps) {
  const shelf = useMemo(() => buildShelf(products, orders), [products, orders]);
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const shelves = useRef<HTMLElement>(null);

  const query = search.trim().toLowerCase();
  const shown = shelf.items.filter((i) => (filter === "all" || i.state === filter) && i.product.name.toLowerCase().includes(query));
  const open = products.find((p) => p.id === openId);
  // Pins of products that have since been removed are dropped on the next save.
  const pinned = pinnedIds.flatMap((id) => products.find((p) => p.id === id) ?? []);
  const [pinning, setPinning] = useState(false);

  async function togglePin(id: string) {
    const ids = pinned.map((p) => p.id);
    const unpin = ids.includes(id);
    if (!unpin && ids.length >= MAX_PINNED) {
      showError("Pin limit reached", `You can pin up to ${MAX_PINNED} products. Unpin one first, then pin this one.`);
      return;
    }
    setPinning(true);
    await runWithFeedback(
      { processing: "Saving…", success: unpin ? "Unpinned" : "Pinned", message: unpin ? "Removed from the top of your shop page." : "Buyers now see it at the top of your shop page." },
      async () => onSellerSaved(await updateMyPins(unpin ? ids.filter((x) => x !== id) : [...ids, id])),
    );
    setPinning(false);
  }

  function showShelf(next: Filter) {
    setFilter(next);
    setSearch("");
    shelves.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      {/* The top bar shows the page name. */}
      <h1 className="sr-only">My shop</h1>
      <Worth shelf={shelf} products={products.length} />

      {shelf.soldOut > 0 && (
        <Alert tone="bad" onClick={() => showShelf("out")}>
          {shelf.soldOut} {shelf.soldOut === 1 ? "product is" : "products are"} sold out. Tap to restock.
        </Alert>
      )}
      {shelf.low > 0 && (
        <Alert tone="todo" onClick={() => showShelf("low")}>
          {shelf.low} {shelf.low === 1 ? "product is" : "products are"} running low.
        </Alert>
      )}

      {products.length > 0 && <Pinned pinned={pinned} busy={pinning} onUnpin={(id) => void togglePin(id)} />}

      <section ref={shelves} aria-labelledby="shelves-title" className="scroll-mt-20 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="shelves-title" className="font-sans text-lg font-extrabold tracking-tight">
            Your goods
          </h2>
          <Link href="/sell/products/new" className={`${primaryButton} h-10 px-4`}>
            <Plus className="h-4 w-4" aria-hidden />
            Add product
          </Link>
        </div>

        {products.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#CFC9BD] bg-white px-6 py-12 text-center">
            <Shirt className="mx-auto h-8 w-8 text-[#0F7A56]" aria-hidden />
            <p className="mt-3 font-sans text-base font-bold">Your shelves are empty</p>
            <p className="mt-1 text-sm text-[#6E6A63]">Add your first product and it will show here.</p>
          </div>
        ) : (
          <>
            <label className="relative block">
              <span className="sr-only">Search your goods</span>
              <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#6E6A63]" aria-hidden />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search your goods"
                className="h-12 w-full rounded-full border border-[#DED9D0] bg-white pr-4 pl-11 text-base focus-visible:outline-2 focus-visible:outline-brand"
              />
            </label>
            <div role="group" aria-label="Filter your goods" className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-0">
              {(
                [
                  ["all", "All", shelf.items.length],
                  ["in", "In stock", shelf.items.length - shelf.low - shelf.soldOut],
                  ["low", "Running low", shelf.low],
                  ["out", "Sold out", shelf.soldOut],
                ] as const
              ).map(([id, label, count]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={filter === id}
                  onClick={() => setFilter(id)}
                  className={`h-10 shrink-0 rounded-full border px-4 text-sm font-semibold whitespace-nowrap transition ${FOCUS} ${
                    filter === id ? "border-brand bg-brand text-white" : "border-[#DED9D0] bg-white text-[#4D4942]"
                  }`}
                >
                  {label} <span className="tabular-nums opacity-70">{count}</span>
                </button>
              ))}
            </div>
            {shown.length === 0 ? (
              <p className="rounded-2xl bg-white px-4 py-10 text-center text-sm text-[#6E6A63]">No goods here.</p>
            ) : (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {shown.map((item) => (
                  <ShelfCard
                    key={item.product.id}
                    item={item}
                    onOpen={() => setOpenId(item.product.id)}
                    pinned={pinnedIds.includes(item.product.id)}
                    // Buyers cannot see a hidden product, so it cannot be newly pinned.
                    pinDisabled={pinning || (!pinnedIds.includes(item.product.id) && hiddenLabel(item.product) !== null)}
                    onPin={() => void togglePin(item.product.id)}
                  />
                ))}
              </ul>
            )}
          </>
        )}
      </section>

      <ShopLinkShare />

      {open && <StockSheet key={open.id} product={open} onSaved={onProductSaved} onClose={() => setOpenId(null)} />}
    </div>
  );
}

/** What the goods left in the shop are worth, and the counts behind it. */
function Worth({ shelf, products }: { shelf: Shelf; products: number }) {
  const stats = [
    ["Pieces in stock", shelf.pieces],
    ["Products", products],
    ["Pieces sold", shelf.sold],
  ] as const;
  return (
    <section className="rounded-3xl bg-brand p-5 text-white">
      <h2 className="text-sm font-medium tracking-normal text-white/80">Worth of goods in your shop</h2>
      <p className="mt-1 font-sans text-4xl font-extrabold tracking-tight break-words tabular-nums">{formatNaira(shelf.worthKobo)}</p>
      <dl className="mt-4 grid grid-cols-3 gap-2">
        {stats.map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse justify-end rounded-2xl bg-white/10 px-2 py-3 text-center">
            <dt className="text-xs text-white/75">{label}</dt>
            <dd className="font-sans text-xl font-extrabold tabular-nums">{value.toLocaleString("en-NG")}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Alert({ tone, onClick, children }: { tone: "bad" | "todo"; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-12 w-full items-center gap-2.5 rounded-2xl px-4 py-3 text-left text-sm font-semibold ${FOCUS} ${tone === "bad" ? "bg-rose-100 text-rose-800" : "bg-[#FFF0CC] text-[#7A4A00]"}`}
    >
      <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">{children}</span>
      <ChevronRight className="h-4 w-4 shrink-0" aria-hidden />
    </button>
  );
}

/** Why buyers cannot see a product, if they cannot. */
function hiddenLabel(product: Product): string | null {
  if (product.reviewStatus === "pending") return "Waiting approval";
  if (product.reviewStatus === "rejected") return "Not approved";
  return product.isPublished ? null : "Hidden";
}

/** What buyers see first on the shop page. */
function Pinned({ pinned, busy, onUnpin }: { pinned: Product[]; busy: boolean; onUnpin: (id: string) => void }) {
  return (
    <section aria-labelledby="pinned-title" className="rounded-3xl bg-[#F6EFFC] p-3 sm:p-4">
      <h2 id="pinned-title" className="flex items-center gap-2 font-sans text-lg font-extrabold tracking-tight">
        <Pin className="h-4 w-4 fill-[#55198B] text-[#55198B]" aria-hidden />
        Pinned
        <span className="text-sm font-semibold text-[#6E6A63] tabular-nums">
          {pinned.length}/{MAX_PINNED}
        </span>
      </h2>
      <p className="mt-0.5 mb-3 text-sm text-[#5D5952]">
        {pinned.length === 0 ? "Tap the pin on a product below. It shows first on your shop page." : "Buyers see these first. Swipe to see them all."}
      </p>
      {pinned.length > 0 && (
        <PinnedRow
          products={pinned}
          action={(product) => (
            <>
              {hiddenLabel(product) && <p className="mb-1 text-center text-[11px] font-semibold text-[#7A4A00]">{hiddenLabel(product)}</p>}
              <button
                type="button"
                disabled={busy}
                onClick={() => onUnpin(product.id)}
                aria-label={`Unpin ${product.name}`}
                className={`h-9 w-full rounded-full border border-[#DED9D0] text-xs font-semibold text-[#4D4942] disabled:opacity-50 ${FOCUS}`}
              >
                Unpin
              </button>
            </>
          )}
        />
      )}
    </section>
  );
}

interface ShelfCardProps {
  item: ShelfItem;
  onOpen: () => void;
  pinned: boolean;
  pinDisabled: boolean;
  onPin: () => void;
}

function ShelfCard({ item, onOpen, pinned, pinDisabled, onPin }: ShelfCardProps) {
  const { product, pieces, state, sold, emptyOptions, lastSoldAt } = item;
  const image = product.images[0]?.url;
  const hidden = hiddenLabel(product);
  const likes = (product.likeBoost ?? 0) + (product.likeCount ?? 0);
  const discount = productDiscount(product, product.priceKobo);
  const colors = getUniqueColors(product.variants);
  const tone: PillTone = state === "out" ? "bad" : state === "low" ? "todo" : "done";
  const lastSale = lastSoldAt && new Date(lastSoldAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

  return (
    <li className="relative min-w-0">
      <button
        type="button"
        onClick={onPin}
        disabled={pinDisabled}
        aria-pressed={pinned}
        aria-label={`${pinned ? "Unpin" : "Pin"} ${product.name}`}
        className={`absolute top-2 right-2 z-10 flex h-10 w-10 items-center justify-center rounded-full shadow transition active:scale-95 disabled:opacity-40 ${FOCUS} ${pinned ? "bg-brand text-white" : "bg-white/95 text-[#111111]"}`}
      >
        <Pin className={`h-4 w-4 ${pinned ? "fill-current" : ""}`} aria-hidden />
      </button>
      <button type="button" onClick={onOpen} className={`flex h-full w-full flex-col overflow-hidden rounded-2xl border border-[#E9E5DC] bg-white text-left transition active:scale-[0.98] ${FOCUS}`}>
        <span className="relative block aspect-[4/5] w-full bg-[#EFEDE8]">
          {image && <Image src={optimizedImageUrl(image, 400)} alt="" fill sizes="(min-width: 1024px) 220px, 50vw" className={`object-cover ${state === "out" ? "opacity-50 grayscale" : ""}`} />}
          <span className="absolute top-2 left-2">
            <Pill tone={tone}>{state === "out" ? "Sold out" : `${pieces} left`}</Pill>
          </span>
          <span className={`absolute right-2 flex h-7 items-center gap-1 rounded-full bg-white/95 px-2 text-[#111111] shadow ${hidden ? "bottom-8" : "bottom-2"}`}>
            <Heart className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden />
            <span className="text-[11px] font-semibold tabular-nums">{formatCompactCount(likes)}</span>
            <span className="sr-only">likes</span>
          </span>
          {hidden && <span className="absolute inset-x-0 bottom-0 bg-black/70 px-2 py-1 text-center text-xs font-semibold text-white">{hidden}</span>}
        </span>
        <span className="flex flex-1 flex-col gap-0.5 p-3">
          <span className="truncate text-sm font-semibold">{product.name}</span>
          <span className="text-sm font-extrabold text-[#0B5A40] tabular-nums">{formatNaira(product.priceKobo)}</span>
          {discount && (
            <span className="flex items-center justify-between gap-1">
              <span className="truncate text-xs text-[#9E9990] line-through">{formatNaira(discount.originalKobo)}</span>
              <DiscountTag percent={discount.percent} color={discount.color} small className="shrink-0" />
            </span>
          )}
          {/* One line, however many colours there are. */}
          <span className="flex flex-nowrap items-center gap-1.5 overflow-hidden py-1">
            {colors.map((swatch) => (
              <span key={swatch.color} title={swatch.color} className="h-3 w-3 shrink-0 rounded-full border border-black/15" style={{ backgroundColor: swatch.colorHex }} />
            ))}
            <span className="sr-only">Colours: {colors.map((c) => c.color).join(", ")}</span>
          </span>
          <span className="text-xs text-[#6E6A63]">
            {sold} sold{lastSale ? ` · last ${lastSale}` : ""}
          </span>
          {state !== "out" && emptyOptions > 0 && (
            <span className="text-xs font-semibold text-rose-700">
              {emptyOptions} {emptyOptions === 1 ? "choice" : "choices"} sold out
            </span>
          )}
        </span>
      </button>
    </li>
  );
}
