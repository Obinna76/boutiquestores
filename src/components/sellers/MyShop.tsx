"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ChevronRight, Plus, Search, Shirt, Store } from "lucide-react";
import { BusinessAuthCard } from "@/components/partner/BusinessAuthCard";
import { LoadProblem, MessagePanel, Pill, WorkspaceSkeleton, primaryButton, type PillTone } from "@/components/partner/workspace";
import { ShopLinkShare } from "@/components/sellers/ShopLinkShare";
import { StockSheet } from "@/components/sellers/StockSheet";
import { optimizedImageUrl } from "@/lib/cloudinary/image";
import { fetchMySeller, fetchSellerOrders, fetchSellerProducts } from "@/lib/sellers/client";
import { buildShelf, type Shelf, type ShelfItem } from "@/lib/sellers/inventory";
import { useAccountStore } from "@/lib/store/account-store";
import { formatNaira } from "@/lib/utils/currency";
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
      products={data.products}
      orders={data.orders}
      onProductSaved={(saved) => setData((prev) => (prev ? { ...prev, products: prev.products.map((p) => (p.id === saved.id ? saved : p)) } : prev))}
    />
  );
}

function Shop({ products, orders, onProductSaved }: { products: Product[]; orders: SellerOrderView[]; onProductSaved: (product: Product) => void }) {
  const shelf = useMemo(() => buildShelf(products, orders), [products, orders]);
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const shelves = useRef<HTMLElement>(null);

  const query = search.trim().toLowerCase();
  const shown = shelf.items.filter((i) => (filter === "all" || i.state === filter) && i.product.name.toLowerCase().includes(query));
  const open = products.find((p) => p.id === openId);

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
                  <ShelfCard key={item.product.id} item={item} onOpen={() => setOpenId(item.product.id)} />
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

function ShelfCard({ item, onOpen }: { item: ShelfItem; onOpen: () => void }) {
  const { product, pieces, state, sold, emptyOptions, lastSoldAt } = item;
  const image = product.images[0]?.url;
  const hidden = hiddenLabel(product);
  const tone: PillTone = state === "out" ? "bad" : state === "low" ? "todo" : "done";
  const lastSale = lastSoldAt && new Date(lastSoldAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

  return (
    <li className="min-w-0">
      <button type="button" onClick={onOpen} className={`flex h-full w-full flex-col overflow-hidden rounded-2xl border border-[#E9E5DC] bg-white text-left transition active:scale-[0.98] ${FOCUS}`}>
        <span className="relative block aspect-[4/5] w-full bg-[#EFEDE8]">
          {image && <Image src={optimizedImageUrl(image, 400)} alt="" fill sizes="(min-width: 1024px) 220px, 50vw" className={`object-cover ${state === "out" ? "opacity-50 grayscale" : ""}`} />}
          <span className="absolute top-2 left-2">
            <Pill tone={tone}>{state === "out" ? "Sold out" : `${pieces} left`}</Pill>
          </span>
          {hidden && <span className="absolute inset-x-0 bottom-0 bg-black/70 px-2 py-1 text-center text-xs font-semibold text-white">{hidden}</span>}
        </span>
        <span className="flex flex-1 flex-col gap-0.5 p-3">
          <span className="truncate text-sm font-semibold">{product.name}</span>
          <span className="text-sm font-extrabold tabular-nums">{formatNaira(product.priceKobo)}</span>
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
