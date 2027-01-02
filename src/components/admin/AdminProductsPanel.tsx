"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { AlertTriangle, BadgeCheck, Check, ChevronDown, Circle, Eye, EyeOff, Footprints, Globe, ImagePlus, Package, Pencil, Plus, Search, Shirt, ShoppingBag, Watch, X } from "lucide-react";
import { motion } from "motion/react";
import { runWithFeedback } from "@/lib/store/feedback-store";
import { DashEmpty, DashStat } from "@/components/ui/dashboard-cards";
import { NIGERIAN_STATES } from "@/lib/constants/nigeria-states";
import { Stagger, StaggerItem } from "@/components/ui/motion";
import VerifiedBadge from "@/components/ui/VerifiedBadge";
import { fetchAdminSellers } from "@/lib/sellers/client";
import { isStoreItem } from "@/lib/sellers/store-seller";
import { productTypeName, typesForCategory } from "@/lib/constants/product-types";
import {
  ITEM_GROUPS,
  audiencesFor,
  audiencesOffered,
  categoryFor,
  defaultSizes,
  findItem,
  groupOfCategory,
  groupsOffered,
  isNumberSized,
  itemFromProduct,
  itemsFor,
  sizesFor,
  suggestName,
  type ItemGroup,
  type ProductItem,
} from "@/lib/constants/product-items";
import { ColorDropdown } from "@/components/admin/ColorDropdown";
import { CATEGORIES } from "@/lib/constants/store";
import { AUDIENCE_LABEL, AUDIENCE_OPTIONS, categoryAudience, productAudience } from "@/lib/utils/audience";
import { getProductTotalStock } from "@/lib/utils/catalog";
import { MAX_PRODUCT_COLORS } from "@/lib/products/color-limit";
import { isOnGoogle } from "@/lib/seo/structured-data";
import { MAX_PRODUCT_IMAGES, uploadProductImages, type UploadPurpose } from "@/lib/cloudinary/upload";
import { nextRandomStock } from "@/lib/products/random-stock";
import { fitOnWhite, groupPhotos, makeCollage } from "@/lib/products/collage";
import { detectMixed } from "@/lib/products/detect-mixed";
import { detectClothColor } from "@/lib/products/detect-color";
import { formatNaira, nairaToKobo } from "@/lib/utils/currency";
import { DISCOUNT_TAG_COLORS, DEFAULT_TAG_COLOR, discountedKobo, productDiscount, type DiscountTagColorId } from "@/lib/utils/discount";
import { DiscountTag } from "@/components/shop/DiscountTag";

/** How a product's discount is chosen in the form. "default" follows the seller's settings. */
type DiscountChoice = "default" | "custom" | "none";

/** A seller's discount settings, passed in by the seller dashboard. */
export interface SellerDiscountSetting {
  enabled: boolean;
  percent: number;
  tagColor: DiscountTagColorId;
}
import type {
  CategorySlug,
  Product,
  ProductAudience,
  ProductImage,
  ProductLabels,
  ProductType,
  ProductVariant,
} from "@/types/store";

interface AdminProductsPanelProps {
  products: Product[];
  onUpdateVariantStock: (productId: string, sku: string, stock: number) => void | Promise<void>;
  onTogglePublished: (productId: string) => void | Promise<void>;
  onAddProduct: (product: Product) => void | Promise<void>;
  onUpdateProduct: (product: Product) => void | Promise<void>;
  /** Sets who one product is for or its type, without opening the form. */
  onLabelProduct: (productId: string, labels: ProductLabels) => Promise<void>;
  /** Seller dashboard: hides store-only fields and limits publishing to approved products. */
  sellerMode?: boolean;
  /** The store's own seller account: its products need no review. */
  autoApproved?: boolean;
  /** Which upload rules the product photos follow. Defaults to the store's own uploads. */
  imagePurpose?: UploadPurpose;
  /** Admin only: approve or reject a seller's product. */
  onReviewProduct?: (productId: string, decision: "approved" | "rejected") => void | Promise<void>;
  /** Admin only: lets Google list a live product's page, or takes it off. */
  onToggleGoogle?: (productId: string) => void;
  /** Seller dashboard only: the seller's discount settings. Hides the discount choice when off. */
  sellerDiscount?: SellerDiscountSetting;
  /** Seller dashboard only: what the shop sells, so the form asks nothing it already knows. */
  sellRange?: { sells?: ItemGroup[]; sellsFor?: ProductAudience[] };
  /** Where "Add product" leads. */
  addHref?: string;
  /** Set on the "Add product" page: only the empty form shows, and this leaves the page. */
  onDone?: () => void;
}

/** A size and color with this many or fewer left counts as low stock. */
const LOW_STOCK = 2;

type StockView = "all" | "published" | "low" | "pending" | "unlabelled" | "offGoogle";

function matchesView(product: Product, view: StockView): boolean {
  if (view === "published") return product.isPublished;
  if (view === "low") return product.variants.some((v) => v.stock <= LOW_STOCK);
  if (view === "pending") return product.reviewStatus === "pending";
  if (view === "unlabelled") return !productAudience(product);
  if (view === "offGoogle") return product.isPublished && !isOnGoogle(product);
  return true;
}

const CATEGORY_NAME = Object.fromEntries(CATEGORIES.map((c) => [c.slug, c.name]));

const REVIEW_LABEL: Record<NonNullable<Product["reviewStatus"]>, string> = {
  pending: "Awaiting review",
  approved: "Approved",
  rejected: "Rejected",
};

interface ProductDraft {
  /** State id the item is sold from. Only for the store's own products; a seller's come from their profile. */
  state: string;
  name: string;
  /** Set once the poster types a name, so the suggested one no longer replaces it. */
  nameEdited: boolean;
  /** What is being sold. With the audience it decides the category. */
  group: ItemGroup | "";
  itemId: string;
  /** Empty until chosen, so nothing is posted under the wrong heading by default. */
  category: CategorySlug | "";
  audience: ProductAudience | "";
  productType: ProductType | "";
  /** The normal price, before any discount. */
  priceNaira: string;
  discountChoice: DiscountChoice;
  /** Used when the choice is "custom". */
  discountPercentInput: string;
  discountColor: DiscountTagColorId;
  description: string;
  tags: string;
  featured: boolean;
  isNewArrival: boolean;
  isPublished: boolean;
  likeBoost: string;
}

interface VariantDraft {
  key: string;
  /** Existing SKU. New variants have no SKU until the product is saved. */
  sku: string;
  isNew: boolean;
  size: string;
  color: string;
  colorHex: string;
  stock: string;
  priceOverrideNaira: string;
}

interface ColorOption {
  name: string;
  colorHex: string;
}

type FormState = { mode: "add" } | { mode: "edit"; product: Product } | null;

/** A part of the form that can be missing or wrong. Saving scrolls to it. */
type Field = "group" | "audience" | "item" | "photos" | "colors" | "sizes" | "price" | "name" | "state" | "discount";

const COLOR_PRESETS: ColorOption[] = [
  { name: "Cream", colorHex: "#EFEAE1" },
  { name: "Oat", colorHex: "#DDD4C6" },
  { name: "Sand", colorHex: "#C7B8A1" },
  { name: "Camel", colorHex: "#C9A88E" },
  { name: "Tan", colorHex: "#D5B297" },
  { name: "Cognac", colorHex: "#8C583A" },
  { name: "Espresso", colorHex: "#4A3228" },
  { name: "Olive", colorHex: "#555B4A" },
  { name: "Navy", colorHex: "#1E2A44" },
  { name: "Grey", colorHex: "#8A8A8A" },
  { name: "Charcoal", colorHex: "#1F1F1F" },
  { name: "Black", colorHex: "#141414" },
  { name: "White", colorHex: "#FFFFFF" },
  { name: "Red", colorHex: "#D62828" },
  { name: "Burgundy", colorHex: "#6D1A2A" },
  { name: "Pink", colorHex: "#F4A6B8" },
  { name: "Hot Pink", colorHex: "#E0457B" },
  { name: "Orange", colorHex: "#F57C20" },
  { name: "Rust", colorHex: "#B7410E" },
  { name: "Yellow", colorHex: "#F7D31C" },
  { name: "Mustard", colorHex: "#D9A521" },
  { name: "Gold", colorHex: "#C9A227" },
  { name: "Brown", colorHex: "#6B4226" },
  { name: "Green", colorHex: "#2E8B57" },
  { name: "Mint", colorHex: "#A8E6CF" },
  { name: "Sky Blue", colorHex: "#87CEEB" },
  { name: "Blue", colorHex: "#2F6FDE" },
  { name: "Royal Blue", colorHex: "#1F3FBF" },
  { name: "Purple", colorHex: "#7B3FA0" },
  { name: "Lilac", colorHex: "#C8A2C8" },
  { name: "Silver", colorHex: "#C0C0C0" },
];

function sameText(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

function newProductId(): string {
  return `prod-${Date.now()}`;
}

function uniqueValues(values: string[]): string[] {
  const out: string[] = [];
  for (const value of values) {
    if (!out.some((o) => sameText(o, value))) out.push(value);
  }
  return out;
}

function comboKey(size: string, color: string): string {
  return `${size.trim().toLowerCase()}|${color.trim().toLowerCase()}`;
}

/** Preset colours plus any colour the product already uses. */
function buildColorOptions(existing: ProductVariant[]): ColorOption[] {
  const options = [...COLOR_PRESETS];
  for (const variant of existing) {
    if (!options.some((o) => sameText(o.name, variant.color))) {
      options.push({ name: variant.color, colorHex: variant.colorHex });
    }
  }
  return options;
}

const EMPTY_DRAFT: ProductDraft = {
  state: "",
  name: "",
  nameEdited: false,
  group: "",
  itemId: "",
  category: "",
  audience: "",
  productType: "",
  priceNaira: "",
  discountChoice: "none",
  discountPercentInput: "",
  discountColor: DEFAULT_TAG_COLOR,
  description: "",
  tags: "",
  featured: true,
  isNewArrival: true,
  isPublished: true,
  likeBoost: "0",
};

/** The answers a new product starts with when the shop has only one to give. */
function startingChoices(range: AdminProductsPanelProps["sellRange"]): Pick<ProductDraft, "group" | "audience" | "category"> {
  const groups = groupsOffered(range?.sells);
  const group = groups.length === 1 ? groups[0] : "";
  const audiences = audiencesOffered(group, range?.sellsFor);
  const audience = group && audiences.length === 1 ? audiences[0] : "";
  return { group, audience, category: categoryFor(group, audience) };
}

const inputClass =
  "mt-1.5 h-12 w-full rounded-xl border border-[#DED9D0] bg-white px-3.5 text-base text-[#111111] transition placeholder:text-[#9E9990] focus:border-[#0F7A56] focus:ring-4 focus:ring-[#0F7A56]/15 focus:outline-none sm:text-sm";
const labelClass = "block text-xs font-semibold text-[#111111]";
const tipClass = "mt-1.5 text-xs leading-relaxed text-[#5D5952]";

const choiceClass = (on: boolean) =>
  `inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border px-3 text-[13px] sm:min-h-12 sm:rounded-xl sm:text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
    on
      ? "border-brand bg-[#EFFAF5] text-[#0B3D2E] ring-1 ring-brand"
      : "border-[#E4E0D8] bg-white text-[#111111] hover:border-[#0F7A56] hover:bg-[#F6FAF8]"
  }`;

const cardClass = "rounded-2xl border bg-white p-4 shadow-[0_1px_3px_rgba(17,17,17,0.05)] sm:p-5";

const GROUP_ICON = { clothes: Shirt, footwear: Footprints, bags: ShoppingBag, accessories: Watch };

function CardTitle({ title, hint }: { title: string; hint?: ReactNode }) {
  return (
    <div className="mb-3">
      <h4 className="font-sans text-[15px] font-bold text-[#111111]">{title}</h4>
      {hint && <p className="mt-0.5 text-xs leading-relaxed text-[#6E6A63]">{hint}</p>}
    </div>
  );
}

/** One part of the form, on its own card. A missing answer is shown in red, right where it belongs. */
function Section({
  field,
  error,
  title,
  hint,
  children,
}: {
  field: Field;
  error: { field: Field; message: string } | null;
  title?: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  const message = error?.field === field ? error.message : null;
  return (
    <div data-field={field} className={`${cardClass} ${message ? "border-red-500 ring-2 ring-red-500/30" : "border-[#E9E5DC]"}`}>
      {title && <CardTitle title={title} hint={hint} />}
      {children}
      {message && (
        <p role="alert" className="mt-3 text-sm font-semibold text-red-700">
          {message}
        </p>
      )}
    </div>
  );
}

function randomKey() {
  return Math.random().toString(36).slice(2, 10);
}

function makeSku(productSuffix: string, size: string) {
  const sizePart = size.toUpperCase().replace(/[^A-Z0-9]+/g, "") || "STD";
  const token = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `OGB-${productSuffix}-${sizePart}-${token}`;
}

function blankVariantDraft(): VariantDraft {
  return {
    key: randomKey(),
    sku: "",
    isNew: true,
    size: "M",
    color: "Cream",
    colorHex: "#EFEAE1",
    stock: "0",
    priceOverrideNaira: "",
  };
}

function variantToDraft(variant: ProductVariant): VariantDraft {
  return {
    key: randomKey(),
    sku: variant.sku,
    isNew: false,
    size: variant.size,
    color: variant.color,
    colorHex: variant.colorHex,
    stock: String(variant.stock),
    priceOverrideNaira:
      variant.priceOverrideKobo !== undefined
        ? String(variant.priceOverrideKobo / 100)
        : "",
  };
}

function productToDraft(product: Product, sellerMode: boolean): ProductDraft {
  return {
    state: product.state ?? "",
    name: product.name,
    nameEdited: true,
    group: groupOfCategory(product.category),
    itemId: itemFromProduct(product).id,
    category: product.category,
    audience: productAudience(product) ?? "",
    productType: product.productType ?? "",
    // The normal price is kept as the crossed-out price when a discount is on.
    priceNaira: String((product.compareAtPriceKobo ?? product.priceKobo) / 100),
    // In the store's form a seller's "default" opens as the same percent, so saving keeps it.
    discountChoice:
      product.discountMode === "default" && sellerMode
        ? "default"
        : product.discountMode === "default" || product.discountMode === "custom"
          ? "custom"
          : "none",
    discountPercentInput: product.discountPercent ? String(product.discountPercent) : "",
    discountColor: product.discountTagColor ?? DEFAULT_TAG_COLOR,
    description: product.description,
    tags: product.tags.join(", "),
    featured: product.featured,
    isNewArrival: product.isNewArrival,
    isPublished: product.isPublished,
    likeBoost: String(product.likeBoost ?? 0),
  };
}

export function AdminProductsPanel({
  products,
  onUpdateVariantStock,
  onTogglePublished,
  onAddProduct,
  onUpdateProduct,
  onLabelProduct,
  sellerMode = false,
  autoApproved = false,
  imagePurpose = "product",
  onReviewProduct,
  onToggleGoogle,
  sellerDiscount,
  sellRange,
  addHref = "",
  onDone,
}: AdminProductsPanelProps) {
  // Sellers see the discount choice only when their discounts are switched on.
  const showDiscount = sellerMode ? !!sellerDiscount?.enabled : true;
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<CategorySlug | "all">(
    "all",
  );
  const [view, setView] = useState<StockView>("all");
  const [expandedProductId, setExpandedProductId] = useState<string>(
    products[0]?.id ?? "",
  );

  const [formState, setFormState] = useState<FormState>(onDone ? { mode: "add" } : null);
  const [draft, setDraft] = useState<ProductDraft>(() => {
    // Start with the location of the newest store product, since items are often posted in batches.
    const newest = products
      .filter((item) => isStoreItem(item.sellerId) && item.state)
      .reduce<Product | null>((a, b) => (a && a.createdAt > b.createdAt ? a : b), null);
    return {
      ...EMPTY_DRAFT,
      ...startingChoices(sellRange),
      state: newest?.state ?? "",
      discountChoice: sellerDiscount?.enabled ? "default" : "none",
      discountColor: sellerDiscount?.tagColor ?? DEFAULT_TAG_COLOR,
    };
  });
  const [variants, setVariants] = useState<VariantDraft[]>([]);
  // Sizes on top of the item's own: typed by the poster, or already on the product being edited.
  const [extraSizes, setExtraSizes] = useState<string[]>([]);
  const [sizeError, setSizeError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<{ field: Field; message: string } | null>(null);
  const [colorsOpen, setColorsOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [colorOptions, setColorOptions] = useState<ColorOption[]>(COLOR_PRESETS);
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [variantSearch, setVariantSearch] = useState("");
  const [customSize, setCustomSize] = useState("");
  const [customColor, setCustomColor] = useState({ name: "", colorHex: "#C9A88E" });
  const [keptImages, setKeptImages] = useState<ProductImage[]>([]);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [labellingId, setLabellingId] = useState<string | null>(null);
  const [labelError, setLabelError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  // Set when the colours were picked from a photo, not by the poster. Cleared when the poster taps a colour.
  const [autoPicked, setAutoPicked] = useState(false);
  // Latest picks, read by the async colour detection so it never overwrites a choice made meanwhile.
  // The photos just picked, shown as pictures before they are uploaded.
  const previews = useMemo(() => newFiles.map((file) => URL.createObjectURL(file)), [newFiles]);
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);
  const picksRef = useRef({ sizes: [] as string[], colors: [] as string[] });
  useEffect(() => {
    picksRef.current = { sizes: selectedSizes, colors: selectedColors };
  }, [selectedSizes, selectedColors]);
  const formRef = useRef<HTMLFormElement>(null);
  // Whether each new photo is already several photos joined. Checked when picked; the poster can change it.
  const [mixed, setMixed] = useState<Map<File, boolean>>(new Map());
  // Items already posted from the photos picked, when they make more than one.
  const [posted, setPosted] = useState(0);
  const checking = newFiles.some((file) => !mixed.has(file));
  const groups = useMemo(
    () => groupPhotos(newFiles.map((file) => mixed.get(file) === true)).map((group) => group.map((i) => newFiles[i])),
    [newFiles, mixed],
  );
  const plainFiles = useMemo(() => newFiles.filter((file) => mixed.get(file) === false), [newFiles, mixed]);
  // The picture the plain photos will become.
  const [collage, setCollage] = useState<{ files: File[]; url: string } | null>(null);
  useEffect(() => {
    if (plainFiles.length < 2) return;
    let url = "";
    let stale = false;
    makeCollage(plainFiles)
      .then((file) => {
        if (stale) return;
        url = URL.createObjectURL(file);
        setCollage({ files: plainFiles, url });
      })
      // The same problem is explained when the product is saved.
      .catch(() => {});
    return () => {
      stale = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [plainFiles]);
  const [sellerNames, setSellerNames] = useState<Record<string, string>>({});

  // Business names for the seller tick on each product (admin view only).
  useEffect(() => {
    if (sellerMode) return;
    fetchAdminSellers()
      .then((list) => setSellerNames(Object.fromEntries(list.map((s) => [s.id, s.businessName]))))
      .catch(() => setSellerNames({}));
  }, [sellerMode]);

  const editedProduct = formState?.mode === "edit" ? formState.product : null;
  const pickedItem = findItem(draft.itemId);
  const sizeOptions = uniqueValues([...(pickedItem ? sizesFor(pickedItem, draft.audience) : []), ...extraSizes]);
  // The shop's own answers, plus those of the product being edited.
  const offeredGroups = ITEM_GROUPS.filter(
    (g) => groupsOffered(sellRange?.sells).includes(g.id) || (editedProduct && groupOfCategory(editedProduct.category) === g.id),
  );
  const editedAudience = editedProduct ? productAudience(editedProduct) : undefined;
  const offeredAudiences = audiencesFor(draft.group).filter(
    (a) => audiencesOffered(draft.group, sellRange?.sellsFor).includes(a) || a === editedAudience,
  );
  // A question with one possible answer, already given, is not asked.
  const knownGroup = offeredGroups.length === 1 && offeredGroups[0].id === draft.group ? offeredGroups[0].label : "";
  const knownAudience = offeredAudiences.length === 1 && offeredAudiences[0] === draft.audience ? AUDIENCE_LABEL[offeredAudiences[0]] : "";
  const productName = draft.nameEdited ? draft.name : suggestName(draft.audience, selectedColors[0] ?? "", pickedItem);
  // A seller's products follow the seller's default. The store's own products follow the store's default.
  const editingSellerProduct = formState?.mode === "edit" && !!formState.product.sellerId;
  const offersDefault = !!sellerDiscount?.enabled && (sellerMode || !editingSellerProduct);

  const discountOptions: { id: DiscountChoice; label: string }[] = [
    ...(offersDefault ? [{ id: "default" as const, label: `Use default (${sellerDiscount?.percent}% off)` }] : []),
    { id: "custom", label: "Choose my own %" },
    { id: "none", label: "No discount" },
  ];

  // Live preview of the discount in the form. Shows nothing until the price and percent are valid.
  const previewNormal = Math.round(Number(draft.priceNaira) * 100);
  const previewPercent =
    draft.discountChoice === "custom"
      ? Math.floor(Number(draft.discountPercentInput))
      : draft.discountChoice === "default"
        ? sellerDiscount?.percent
        : undefined;
  const discountPreview =
    previewPercent !== undefined &&
    Number.isFinite(previewPercent) &&
    previewPercent >= 1 &&
    previewPercent <= 90 &&
    previewNormal >= 50000
      ? {
          percent: previewPercent,
          normalKobo: previewNormal,
          saleKobo: discountedKobo(previewNormal, previewPercent),
          color: DISCOUNT_TAG_COLORS.find(
            (c) => c.id === (draft.discountChoice === "custom" ? draft.discountColor : (sellerDiscount?.tagColor ?? DEFAULT_TAG_COLOR)),
          ) ?? DISCOUNT_TAG_COLORS[0],
        }
      : null;
  const isFormOpen = formState !== null;
  const isEditing = formState?.mode === "edit";
  // New products are the store seller's, which sells from its own state. Only older store products still choose one.
  const picksState = !sellerMode && !!editedProduct && !editedProduct.sellerId;
  // Waiting for review or rejected: only Approve puts it in the shop.
  const needsApproval = !!editedProduct?.reviewStatus && editedProduct.reviewStatus !== "approved";

  useEffect(() => {
    if (formState && formState.mode === "edit") {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [formState]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== "all" && p.category !== categoryFilter) {
        return false;
      }
      if (!matchesView(p, view)) return false;
      if (q && !p.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [products, categoryFilter, search, view]);

  function countView(target: StockView): number {
    return products.filter((p) => matchesView(p, target)).length;
  }

  const unlabelledCount = countView("unlabelled");
  const offGoogleCount = countView("offGoogle");

  function toggleView(target: StockView) {
    setView((current) => (current === target ? "all" : target));
  }

  function clearFilters() {
    setView("all");
    setCategoryFilter("all");
    setSearch("");
  }

  /** Any change to the form takes the last warning off the fields and the Save buttons. */
  function clearError() {
    setFieldError(null);
    setSaveError(null);
  }

  function patchDraft(patch: Partial<ProductDraft>) {
    setDraft((prev) => ({ ...prev, ...patch }));
    clearError();
  }

  /** Ticks only these sizes and rebuilds the stock rows. */
  function applySizes(sizes: string[]) {
    setSelectedSizes(sizes);
    setSizeError(null);
    syncVariants(sizes, selectedColors);
  }

  /** Keeps the ticked sizes the item still comes in. */
  function fitSizes(picked: ProductItem | undefined, audience: ProductAudience | "") {
    const offered = picked ? sizesFor(picked, audience) : [];
    const kept = selectedSizes.filter((size) => offered.some((o) => sameText(o, size)));
    setExtraSizes([]);
    // A seller ticks the size themselves, as they type the price. The store's form still ticks "One Size" for them.
    applySizes(kept.length > 0 || !picked || sellerMode ? kept : defaultSizes(picked));
  }

  function chooseGroup(group: ItemGroup) {
    if (group === draft.group) return;
    const offered = audiencesOffered(group, sellRange?.sellsFor);
    const audience = offered.length === 1 ? offered[0] : draft.audience && offered.includes(draft.audience) ? draft.audience : "";
    patchDraft({ group, audience, itemId: "", productType: "", category: categoryFor(group, audience) });
    fitSizes(undefined, audience);
  }

  function chooseAudience(audience: ProductAudience) {
    if (audience === draft.audience) return;
    const picked = pickedItem?.audiences.includes(audience) ? pickedItem : undefined;
    patchDraft({
      audience,
      category: categoryFor(draft.group, audience),
      ...(picked ? {} : { itemId: "", productType: "" }),
    });
    fitSizes(picked, audience);
  }

  function chooseItem(picked: ProductItem) {
    if (picked.id === draft.itemId) return;
    patchDraft({ itemId: picked.id, productType: picked.productType ?? "" });
    fitSizes(picked, draft.audience);
  }

  async function labelProduct(productId: string, labels: ProductLabels) {
    setLabelError(null);
    setLabellingId(productId);
    try {
      await onLabelProduct(productId, labels);
    } catch (error) {
      setLabelError(error instanceof Error ? error.message : "Could not save. Try again.");
    } finally {
      setLabellingId(null);
    }
  }

  function patchVariant(key: string, patch: Partial<VariantDraft>) {
    setVariants((prev) =>
      prev.map((v) => (v.key === key ? { ...v, ...patch } : v)),
    );
  }

  function openEditForm(product: Product) {
    const sizes = uniqueValues(product.variants.map((v) => v.size));
    const colors = uniqueValues(product.variants.map((v) => v.color));
    setDraft(productToDraft(product, sellerMode));
    setVariants(product.variants.map(variantToDraft));
    setExtraSizes(sizes);
    resetPrompts();
    setColorOptions(buildColorOptions(product.variants));
    setSelectedSizes(sizes);
    setSelectedColors(colors);
    setVariantSearch("");
    setCustomSize("");
    setCustomColor({ name: "", colorHex: "#C9A88E" });
    setKeptImages(product.images);
    setNewFiles([]);
    setSaveError(null);
    setAutoPicked(false);
    setFormState({ mode: "edit", product });
  }

  function resetPrompts() {
    setSizeError(null);
    clearError();
    setColorsOpen(false);
    setMoreOpen(false);
  }

  function closeForm() {
    if (onDone) return onDone();
    setFormState(null);
    setSaveError(null);
  }

  /** Rebuild the size × colour rows from the picks, keeping stock already typed. */
  function syncVariants(
    sizes: string[],
    colors: string[],
    options: ColorOption[] = colorOptions,
  ) {
    // New rows get a random starting stock (3 to 10). It is drawn here, in the handler, not inside the state update.
    const drawn = new Map<string, number>();
    for (const size of sizes) {
      for (const color of colors) drawn.set(comboKey(size, color), nextRandomStock());
    }
    setVariants((prev) => {
      const next: VariantDraft[] = [];
      for (const size of sizes) {
        for (const color of colors) {
          const existing = prev.find(
            (v) => sameText(v.size, size) && sameText(v.color, color),
          );
          if (existing) {
            next.push(existing);
            continue;
          }
          const option = options.find((o) => sameText(o.name, color));
          next.push({
            ...blankVariantDraft(),
            size,
            color,
            colorHex: option?.colorHex ?? "#C9A88E",
            stock: String(drawn.get(comboKey(size, color)) ?? 0),
          });
        }
      }
      return next;
    });
  }

  function toggleSize(size: string) {
    const next = selectedSizes.some((s) => sameText(s, size))
      ? selectedSizes.filter((s) => !sameText(s, size))
      : [...selectedSizes, size];
    // Kept in the order the buttons show them, whatever order they were tapped in.
    const order = (value: string) => {
      const index = sizeOptions.findIndex((o) => sameText(o, value));
      return index === -1 ? sizeOptions.length : index;
    };
    clearError();
    applySizes([...next].sort((a, b) => order(a) - order(b)));
  }

  const colorLimitReached = selectedColors.length >= MAX_PRODUCT_COLORS;

  function toggleColor(color: string) {
    const selected = selectedColors.some((c) => sameText(c, color));
    if (!selected && colorLimitReached) return;
    const next = selected
      ? selectedColors.filter((c) => !sameText(c, color))
      : [...selectedColors, color];
    setSelectedColors(next);
    setAutoPicked(false);
    clearError();
    syncVariants(selectedSizes, next);
  }

  function addCustomSize() {
    const size = customSize.trim();
    if (!size) return;
    if (pickedItem && isNumberSized(pickedItem) && !/^\d{1,2}(\.5)?$/.test(size)) {
      setSizeError(`${pickedItem.name || "This item"} is sized in numbers, like ${sizeOptions[0]}.`);
      return;
    }
    if (!sizeOptions.some((s) => sameText(s, size))) {
      setExtraSizes((prev) => [...prev, size]);
    }
    if (!selectedSizes.some((s) => sameText(s, size))) toggleSize(size);
    setCustomSize("");
  }

  function addCustomColor() {
    const name = customColor.name.trim();
    if (!name || colorLimitReached) return;
    const options = colorOptions.some((o) => sameText(o.name, name))
      ? colorOptions
      : [...colorOptions, { name, colorHex: customColor.colorHex }];
    setColorOptions(options);
    if (!selectedColors.some((c) => sameText(c, name))) {
      const next = [...selectedColors, name];
      setSelectedColors(next);
      clearError();
      syncVariants(selectedSizes, next, options);
    }
    setCustomColor((prev) => ({ ...prev, name: "" }));
  }

  /**
   * Picks colours from the cloth in newly added photos, only when the poster has chosen no colour.
   */
  async function autoPickColors(files: File[]) {
    if (picksRef.current.colors.length > 0) return;
    const found: string[] = [];
    for (const file of files) {
      const option = await detectClothColor(file, colorOptions);
      if (option && !found.some((name) => sameText(name, option.name))) found.push(option.name);
    }
    // The poster may have chosen colours while the photos were being read.
    if (found.length === 0 || picksRef.current.colors.length > 0) return;
    const colors = found.slice(0, MAX_PRODUCT_COLORS);
    setSelectedColors(colors);
    syncVariants(picksRef.current.sizes, colors);
    setAutoPicked(true);
  }

  /** Says what is missing under that part of the form, scrolls to it and puts the cursor there. */
  function fail(field: Field, message: string) {
    // Drawn straight away: a closed list must be open before it can be focused, and phones
    // only raise the keyboard while the tap on Save is still being handled.
    flushSync(() => {
      setFieldError({ field, message });
      setSaveError(message);
      if (field === "colors") setColorsOpen(true);
      if (field === "discount") setMoreOpen(true);
    });
    const section = formRef.current?.querySelector(`[data-field="${field}"]`);
    if (!section) return;
    section.scrollIntoView({ behavior: "smooth", block: "center" });
    const targets = [...section.querySelectorAll<HTMLElement>("[data-focus]"), ...section.querySelectorAll<HTMLElement>("input, select, button")];
    // The first one on screen: phones and wider screens show different colour pickers.
    targets.find((el) => el.getClientRects().length > 0)?.focus({ preventScroll: true });
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!formState || isSaving) return;

    if (!draft.group) return fail("group", "Choose what you are selling.");
    const { category, audience } = draft;
    if (!audience || !category) return fail("audience", "Choose who it is for.");
    if (!pickedItem) return fail("item", "Choose what it is.");
    if (sellerMode && keptImages.length + newFiles.length === 0) return fail("photos", "Add a photo.");
    if (keptImages.length + newFiles.length > MAX_PRODUCT_IMAGES) {
      return fail("photos", `A product can have up to ${MAX_PRODUCT_IMAGES} images.`);
    }
    if (checking) return fail("photos", "Still checking your photos. Tap save again.");
    if (formState.mode === "edit" && groups.length > 1) {
      return fail("photos", "A product has one picture. Add the other mixed photos as new products.");
    }
    if (selectedColors.length === 0) return fail("colors", "Choose a colour.");
    if (selectedColors.length > MAX_PRODUCT_COLORS) {
      return fail("colors", `A product can have up to ${MAX_PRODUCT_COLORS} colours. Remove ${selectedColors.length - MAX_PRODUCT_COLORS} to save.`);
    }
    if (selectedSizes.length === 0 || variants.length === 0) return fail("sizes", "Choose a size.");
    if (!draft.priceNaira.trim()) return fail("price", "Add a price.");
    const priceNum = Number(draft.priceNaira);
    if (!Number.isFinite(priceNum) || priceNum < 500) return fail("price", "Price must be at least ₦500.");
    const name = productName.trim();
    if (!name) return fail("name", "Type the product name.");
    if (picksState && !draft.state) return fail("state", "Choose the state this item is in.");
    // The discount the form asked for. A seller's "default" is worked out on the server from their settings.
    const choice: DiscountChoice = showDiscount ? draft.discountChoice : "none";
    const discountApplies = choice === "custom" || (choice === "default" && offersDefault);
    const customPercent = Math.floor(Number(draft.discountPercentInput));
    if (choice === "custom" && (!Number.isFinite(customPercent) || customPercent < 1 || customPercent > 90)) {
      return fail("discount", "Enter a discount from 1 to 90%.");
    }
    if (discountApplies) {
      const salePrice = discountedKobo(
        nairaToKobo(priceNum),
        choice === "custom" ? customPercent : (sellerDiscount?.percent ?? 0),
      );
      if (salePrice < 50000) return fail("discount", "With this discount the price would be under ₦500.");
    }

    const productId =
      formState.mode === "edit" ? formState.product.id : newProductId();
    const suffix = productId.slice(-4);

    const seenCombos = new Set<string>();
    const cleanVariants: ProductVariant[] = [];
    for (const v of variants) {
      const size = v.size.trim() || "One Size";
      const color = v.color.trim() || "Default";
      const combo = `${size.toLowerCase()}|${color.toLowerCase()}`;
      if (seenCombos.has(combo)) {
        setSaveError(`Size "${size}" in colour "${color}" is listed twice.`);
        return;
      }
      seenCombos.add(combo);

      const variant: ProductVariant = {
        sku: v.isNew ? makeSku(suffix, size) : v.sku,
        size,
        color,
        colorHex: v.colorHex,
        stock: Math.max(0, Math.floor(Number(v.stock) || 0)),
      };
      // A discount covers every size and colour, so size prices are not used with one.
      if (v.priceOverrideNaira.trim() && !discountApplies) {
        const override = Number(v.priceOverrideNaira);
        if (!Number.isFinite(override) || override < 500) {
          setSaveError(`Price override for ${size} / ${color} must be at least ₦500.`);
          return;
        }
        variant.priceOverrideKobo = nairaToKobo(override);
      }
      cleanVariants.push(variant);
    }

    setSaveError(null);
    setIsSaving(true);
    const original = formState.mode === "edit" ? formState.product : null;
    // One item is saved at a time. The photos of the others stay in the form for the next save.
    const current = groups[0] ?? [];
    const rest = newFiles.filter((file) => !current.includes(file));
    const total = posted + Math.max(1, groups.length);
    const sent = sellerMode && !autoApproved;
    const saved = await runWithFeedback(
      {
        processing: newFiles.length > 0 ? "Uploading your product…" : "Saving…",
        success: rest.length > 0 ? `Item ${posted + 1} of ${total} ${sent ? "sent" : "saved"}` : sent ? "Sent for approval" : "Saved",
        message:
          rest.length > 0
            ? "Now pick the colours and stock for the next one, then save it. If you leave now, the rest are not posted."
            : sent
              ? `${name} will show in the shop once it is approved.`
              : `${name} is saved.`,
        onOk: rest.length > 0 ? () => showField(formRef.current, "photos") : onDone,
      },
      async () => {
    // Plain photos are joined into one picture. A mixed photo is kept whole.
    const toUpload =
      current.length > 1 ? [await makeCollage(current)] : current.length === 1 && mixed.get(current[0]) ? [await fitOnWhite(current[0])] : current;
    const uploaded = await uploadProductImages(toUpload, name, imagePurpose);

    const images = [...keptImages, ...uploaded];
    const tags = draft.tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    const now = new Date().toISOString();

    const product: Product = {
      id: productId,
      slug: original
        ? original.slug
        : `${name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/(^-|-$)/g, "")}-${suffix}`,
      name,
      description: draft.description.trim(),
      category,
      audience,
      ...(picksState ? { state: draft.state } : {}),
      ...(draft.productType ? { productType: draft.productType } : {}),
      // The normal price. The stored price is worked out from the discount when it is saved.
      priceKobo: nairaToKobo(priceNum),
      discountMode: choice,
      ...(choice === "custom"
        ? { discountPercent: customPercent, discountTagColor: draft.discountColor }
        : choice === "default" && sellerDiscount
          ? { discountPercent: sellerDiscount.percent, discountTagColor: sellerDiscount.tagColor }
          : {}),
      images:
        images.length > 0
          ? images
          : [
              {
                publicId: `placeholder-${productId}`,
                url: "/images/placeholder-product.svg",
                alt: name,
              },
            ],
      variants: cleanVariants,
      featured: draft.featured,
      isNewArrival: draft.isNewArrival,
      isPublished: draft.isPublished,
      likeBoost: Math.max(0, Math.floor(Number(draft.likeBoost) || 0)),
      tags: tags.length > 0 ? tags : [category],
      createdAt: original ? original.createdAt : now,
      updatedAt: now,
    };

    if (original) {
      await onUpdateProduct(product);
    } else {
      await onAddProduct(product);
      setExpandedProductId(product.id);
    }
    // On the add page the form stays behind the screen until OK is tapped.
    if (!onDone && rest.length === 0) closeForm();
      },
    );
    setIsSaving(false);
    if (saved) startNextItem(rest, total);
  }

  /** Keeps the name, price and sizes for the next item; its colours and stock are chosen afresh. */
  function startNextItem(rest: File[], total: number) {
    if (rest.length === 0) return setPosted(0);
    setPosted(total - groupPhotos(rest.map((file) => mixed.get(file) === true)).length);
    setNewFiles(rest);
    setSelectedColors([]);
    setVariants([]);
    setAutoPicked(false);
    picksRef.current = { sizes: selectedSizes, colors: [] };
    const next = groupPhotos(rest.map((file) => mixed.get(file) === true))[0];
    void autoPickColors(next.map((i) => rest[i]));
  }

  const review = (productId: string, decision: "approved" | "rejected") =>
    void runWithFeedback(
      { processing: "Processing…", success: "Done", message: decision === "approved" ? "Product approved." : "Product rejected." },
      async () => onReviewProduct?.(productId, decision),
    );

  function addPhotos(list: FileList | null) {
    clearError();
    const picked = Array.from(list ?? []);
    if (picked.length === 0) return;
    // A product has one picture, so new photos take the place of the saved one.
    setKeptImages([]);
    const accepted = picked.slice(0, Math.max(0, MAX_PRODUCT_IMAGES - newFiles.length));
    setNewFiles((prev) => [...prev, ...accepted].slice(0, MAX_PRODUCT_IMAGES));
    if (accepted.length > 0) void checkPhotos(accepted);
  }

  /** Finds the mixed photos first, so colours are read from the first item only. */
  async function checkPhotos(added: File[]) {
    const answers = await Promise.all(added.map(detectMixed));
    // An answer the poster has already given is kept.
    setMixed((prev) => {
      const next = new Map(prev);
      added.forEach((file, i) => next.set(file, prev.get(file) ?? answers[i]));
      return next;
    });
    const all = [...newFiles, ...added];
    const first = groupPhotos(all.map((file) => mixed.get(file) ?? answers[added.indexOf(file)] ?? false))[0];
    await autoPickColors(first.map((i) => all[i]));
  }

  const photos = [
    ...keptImages.map((image, index) => ({
      key: image.publicId,
      url: image.url,
      file: undefined,
      remove: () => setKeptImages((prev) => prev.filter((_, i) => i !== index)),
    })),
    ...newFiles.map((file, index) => ({
      key: `${file.name}-${index}`,
      url: previews[index],
      file,
      remove: () => setNewFiles((prev) => prev.filter((_, i) => i !== index)),
    })),
  ];

  const price = Number(draft.priceNaira);
  const checklist: { field: Field; label: string; done: boolean }[] = [
    { field: draft.group ? (draft.audience ? "item" : "audience") : "group", label: "What it is", done: !!pickedItem },
    ...(sellerMode ? [{ field: "photos" as const, label: "Photo", done: photos.length > 0 }] : []),
    { field: "colors", label: "Colour", done: selectedColors.length > 0 },
    { field: "sizes", label: "Size", done: selectedSizes.length > 0 },
    { field: "price", label: "Price", done: price >= 500 },
    ...(picksState ? [{ field: "state" as const, label: "Location", done: !!draft.state }] : []),
  ];
  const leftToDo = checklist.filter((item) => !item.done).length;

  function showField(form: HTMLFormElement | null, field: Field) {
    form?.querySelector(`[data-field="${field}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  const saveLabel = isSaving ? "Saving…" : isEditing ? "Save changes" : "Save product";
  const saveClass = "h-12 rounded-full bg-brand px-6 text-sm font-bold text-white transition hover:bg-brand-hover disabled:opacity-60";
  const cancelClass = "h-12 rounded-full border border-[#DED9D0] bg-white px-5 text-sm font-semibold text-[#111111] transition hover:border-[#0F7A56]";

  const renderForm = () =>
    formState && (
        <form
          ref={formRef}
          onSubmit={handleSubmit}
          noValidate
          className={`scroll-mt-20 ${onDone ? "" : "rounded-3xl border border-[#9FD4BF] bg-[#F7F5F2] p-3 sm:p-5"}`}
        >
          {/* The add page is named by its top bar and heading, so the title shows only when editing. */}
          <h3 className={onDone ? "sr-only" : "mb-4 font-sans text-lg font-extrabold text-[#111111]"}>
            {isEditing ? `Edit product: ${formState.product.name}` : "Add a product"}
          </h3>

          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="min-w-0 space-y-4">
          {(knownGroup || knownAudience) && (
            <p className="rounded-2xl border border-[#CBE9DD] bg-[#EFFAF5] px-4 py-3 text-sm text-[#5D5952]">
              <span className="font-semibold text-[#111111]">
                {knownGroup ? `${knownGroup}${knownAudience ? ` for ${knownAudience}` : ""}` : `For ${knownAudience}`}
              </span>
              {" · "}
              <Link href="/sell/settings?section=sells" className="font-semibold text-[#0B5A40] underline underline-offset-4">
                Change what you sell
              </Link>
            </p>
          )}

          {!knownGroup && (
          <Section field="group" error={fieldError} title="What are you selling?">
            <div role="group" aria-label="What are you selling?" className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {offeredGroups.map((g) => {
                const Icon = GROUP_ICON[g.id];
                return (
                  <button
                    key={g.id}
                    type="button"
                    aria-pressed={draft.group === g.id}
                    onClick={() => chooseGroup(g.id)}
                    className={`sm:min-h-20! sm:flex-col ${choiceClass(draft.group === g.id)}`}
                  >
                    <Icon className="h-4 w-4 sm:h-6 sm:w-6" aria-hidden />
                    {g.label}
                  </button>
                );
              })}
            </div>
          </Section>
          )}

          {draft.group && !knownAudience && (
            <Section field="audience" error={fieldError} title="Who is it for?">
              <div role="group" aria-label="Who is it for?" className="flex max-w-md gap-2.5">
                {offeredAudiences.map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={draft.audience === option}
                    onClick={() => chooseAudience(option)}
                    className={`flex-1 ${choiceClass(draft.audience === option)}`}
                  >
                    {draft.audience === option && <Check className="h-4 w-4" aria-hidden />}
                    {AUDIENCE_LABEL[option]}
                  </button>
                ))}
              </div>
            </Section>
          )}

          {draft.group && draft.audience && (
            <Section field="item" error={fieldError} title="What is it?">
              <div role="group" aria-label="What is it?" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
                {itemsFor(draft.group, draft.audience).map((i) => (
                  <button key={i.id} type="button" aria-pressed={draft.itemId === i.id} onClick={() => chooseItem(i)} className={choiceClass(draft.itemId === i.id)}>
                    {i.name || "Other"}
                  </button>
                ))}
              </div>
            </Section>
          )}

          {/* Images */}
          <Section
            field="photos"
            error={fieldError}
            title="Photos"
            hint={`Up to ${MAX_PRODUCT_IMAGES}. Plain photos are joined into one picture. An already-mixed photo is posted as its own item.${isEditing ? " New photos replace the saved picture." : ""}`}
          >
            <div className={photos.length === 0 ? "" : "grid grid-cols-3 gap-2.5 sm:grid-cols-4 xl:grid-cols-6"}>
              {photos.map((photo, index) => (
                <div key={photo.key} className="min-w-0">
                <div className="relative aspect-[4/5] overflow-hidden rounded-xl border border-[#E9E5DC] bg-[#EFEDE8]">
                  {photo.url && <Image src={photo.url} alt={`Photo ${index + 1}`} fill unoptimized sizes="160px" className="object-cover" />}
                  {photo.file && photo.file === plainFiles[0] && plainFiles.length > 1 ? (
                    <span className="absolute bottom-1.5 left-1.5 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-bold text-white">Big</span>
                  ) : (
                    index === 0 && (
                      <span className="absolute bottom-1.5 left-1.5 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-bold text-white">Cover</span>
                    )
                  )}
                  <button
                    type="button"
                    onClick={photo.remove}
                    aria-label={`Remove photo ${index + 1}`}
                    className="absolute top-1.5 right-1.5 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-[#111111] shadow"
                  >
                    <X className="h-4 w-4" aria-hidden />
                  </button>
                </div>
                  {photo.file && (
                    <label className="mt-1.5 flex min-h-8 items-center gap-1.5 text-[11px] font-semibold text-[#111111]">
                      <input
                        type="checkbox"
                        checked={mixed.get(photo.file!) === true}
                        disabled={!mixed.has(photo.file!)}
                        onChange={(e) => {
                          clearError();
                          setMixed((prev) => new Map(prev).set(photo.file!, e.target.checked));
                        }}
                        className="h-4 w-4 accent-[#0F7A56]"
                      />
                      Already mixed
                    </label>
                  )}
                </div>
              ))}

              {photos.length < MAX_PRODUCT_IMAGES && (
                <label
                  className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#CBE9DD] bg-[#F6FAF8] text-center text-[#0B5A40] transition hover:border-[#0F7A56] focus-within:border-brand ${
                    photos.length === 0 ? "w-full px-4 py-8" : "aspect-[4/5]"
                  }`}
                >
                  <ImagePlus className={photos.length === 0 ? "h-9 w-9" : "h-6 w-6"} aria-hidden />
                  <span className="text-sm font-bold">{photos.length === 0 ? "Add photos" : "Add"}</span>
                  {photos.length === 0 && <span className="text-xs text-[#6E6A63]">Take a picture or choose from your phone</span>}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    data-focus
                    className="sr-only"
                    onChange={(e) => {
                      addPhotos(e.target.files);
                      e.target.value = "";
                    }}
                  />
                </label>
              )}
            </div>
            {groups.length > 0 && (posted > 0 || groups.length > 1) && (
              <p role="status" className="mt-4 rounded-xl border border-[#F2D9A6] bg-[#FFF8E8] px-3 py-2.5 text-xs font-semibold text-[#7A4E00]">
                {isEditing
                  ? "A product has one picture. Add the other mixed photos as new products."
                  : posted > 0
                  ? `Item ${posted + 1} of ${posted + groups.length}. Pick its colours and stock, then save. If you leave now, the rest are not posted.`
                  : `These photos make ${groups.length} items. You save them one at a time, with the same name, price and sizes.`}
              </p>
            )}
            {!checking && (groups.length > 1 || plainFiles.length > 1) && (
              <div className="mt-4">
                <p className="mb-2 text-xs font-semibold text-[#111111]">How buyers will see {groups.length > 1 ? "them" : "it"}</p>
                <ol className="flex flex-wrap gap-3">
                  {groups.map((group, i) => {
                    const url = group.length > 1 ? (collage?.files === plainFiles ? collage.url : "") : previews[newFiles.indexOf(group[0])];
                    return (
                      <li key={`${group[0].name}-${i}`} className={groups.length > 1 ? "w-28" : "w-full max-w-[18rem]"}>
                        <div className="relative aspect-[4/5] overflow-hidden rounded-xl border border-[#E9E5DC] bg-white">
                          {url && (
                            <Image src={url} alt={`Item ${posted + i + 1}`} fill unoptimized sizes="288px" className={group.length > 1 ? "object-cover" : "object-contain"} />
                          )}
                        </div>
                        {groups.length > 1 && <p className="mt-1 text-[11px] font-semibold text-[#6E6A63]">Item {posted + i + 1}</p>}
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}
          </Section>

          {/* Colours */}
          <Section field="colors" error={fieldError}>
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-sans text-[15px] font-bold text-[#111111]">
                  Colours <span className="text-xs font-semibold text-[#6E6A63]">{selectedColors.length}/{MAX_PRODUCT_COLORS}</span>
                </h4>
                <div className="hidden sm:block">
                <div className="relative w-44">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#6E6A63]" />
                  <input
                    type="search"
                    value={variantSearch}
                    onChange={(e) => setVariantSearch(e.target.value)}
                    placeholder="Search colour..."
                    className="h-8 w-full rounded-lg border border-[#DED9D0] bg-[#F7F5F2] pr-2.5 pl-8 text-xs text-[#111111]"
                  />
                </div>
                </div>
              </div>

              <div className="mt-3 sm:hidden">
                <ColorDropdown
                  options={colorOptions}
                  selected={selectedColors}
                  onToggle={toggleColor}
                  limitReached={colorLimitReached}
                  open={colorsOpen}
                  onOpenChange={setColorsOpen}
                >
              <div className="mt-3 flex flex-wrap items-end gap-2 border-t border-[#E9E5DC] pt-3">
                <div className="min-w-[10rem] flex-1">
                  <label className="block text-[11px] font-semibold text-[#6E6A63]">New colour name</label>
                  <input
                    type="text"
                    value={customColor.name}
                    onChange={(e) => setCustomColor((prev) => ({ ...prev, name: e.target.value }))}
                    placeholder="e.g. Terracotta"
                    className="mt-1 h-9 w-full rounded-lg border border-[#DED9D0] bg-[#F7F5F2] px-2.5 text-xs text-[#111111]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#6E6A63]">Swatch</label>
                  <input
                    type="color"
                    value={customColor.colorHex}
                    onChange={(e) => setCustomColor((prev) => ({ ...prev, colorHex: e.target.value }))}
                    className="mt-1 h-9 w-12 rounded-lg border border-[#DED9D0] bg-white p-1"
                  />
                </div>
                <button
                  type="button"
                  onClick={addCustomColor}
                  disabled={colorLimitReached}
                  className="disabled:cursor-not-allowed disabled:opacity-40 inline-flex h-9 items-center gap-1 rounded-full border border-[#DED9D0] px-3.5 text-[11px] font-semibold text-[#111111] hover:border-[#0F7A56]"
                >
                  <Plus className="h-3 w-3" />
                  Add colour
                </button>
              </div>
                </ColorDropdown>
              </div>

              <div className="hidden sm:block">
              <div className="mt-3 flex flex-wrap gap-2">
                {colorOptions
                  .filter((o) => {
                    const q = variantSearch.trim().toLowerCase();
                    return !q || o.name.toLowerCase().includes(q);
                  })
                  .map((option) => {
                    const on = selectedColors.some((c) => sameText(c, option.name));
                    return (
                      <button
                        key={option.name}
                        type="button"
                        onClick={() => toggleColor(option.name)}
                        disabled={!on && colorLimitReached}
                        aria-pressed={on}
                        className={`disabled:cursor-not-allowed disabled:opacity-40 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                          on
                            ? "border-brand bg-brand text-white"
                            : "border-[#DED9D0] bg-white text-[#111111] hover:border-[#0F7A56]"
                        }`}
                      >
                        <span
                          className="h-3 w-3 rounded-full border border-black/15"
                          style={{ backgroundColor: option.colorHex }}
                        />
                        {on && <Check className="h-3 w-3" />}
                        {option.name}
                      </button>
                    );
                  })}
                {colorOptions.every(
                  (o) => !o.name.toLowerCase().includes(variantSearch.trim().toLowerCase()),
                ) && (
                  <p className="text-xs text-[#6E6A63]">
                    No colour matches &quot;{variantSearch}&quot;. Add it below.
                  </p>
                )}
              </div>

              </div>

              {colorLimitReached && (
                <p role="status" className="mt-3 text-xs font-semibold text-amber-700">
                  You can choose up to {MAX_PRODUCT_COLORS} colours. Remove one to pick another.
                </p>
              )}

              {autoPicked && selectedColors.length > 0 && (
                <p className="mt-3 text-[11px] font-semibold text-amber-700">
                  Colour picked from your photo. Tap a colour to change it.
                </p>
              )}

              <div className="hidden sm:block">
              <div className="mt-3 flex flex-wrap items-end gap-2 border-t border-[#E9E5DC] pt-3">
                <div className="min-w-[10rem] flex-1">
                  <label className="block text-[11px] font-semibold text-[#6E6A63]">New colour name</label>
                  <input
                    type="text"
                    value={customColor.name}
                    onChange={(e) => setCustomColor((prev) => ({ ...prev, name: e.target.value }))}
                    placeholder="e.g. Terracotta"
                    className="mt-1 h-9 w-full rounded-lg border border-[#DED9D0] bg-[#F7F5F2] px-2.5 text-xs text-[#111111]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#6E6A63]">Swatch</label>
                  <input
                    type="color"
                    value={customColor.colorHex}
                    onChange={(e) => setCustomColor((prev) => ({ ...prev, colorHex: e.target.value }))}
                    className="mt-1 h-9 w-12 rounded-lg border border-[#DED9D0] bg-white p-1"
                  />
                </div>
                <button
                  type="button"
                  onClick={addCustomColor}
                  disabled={colorLimitReached}
                  className="disabled:cursor-not-allowed disabled:opacity-40 inline-flex h-9 items-center gap-1 rounded-full border border-[#DED9D0] px-3.5 text-[11px] font-semibold text-[#111111] hover:border-[#0F7A56]"
                >
                  <Plus className="h-3 w-3" />
                  Add colour
                </button>
              </div>
              </div>
            </div>
          </Section>

          {/* Sizes */}
          <Section field="sizes" error={fieldError}>
            <div>
              <CardTitle
                title={pickedItem?.scale === "shoe" ? "Shoe sizes" : pickedItem?.scale === "waist" ? "Waist sizes" : "Sizes"}
                hint="Tap every size you have."
              />
              {sizeOptions.length === 0 ? (
                <p className="mt-2 text-xs text-[#6E6A63]">Choose what it is above to see its sizes.</p>
              ) : (
                <>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {sizeOptions.map((size) => {
                      const on = selectedSizes.some((s) => sameText(s, size));
                      return (
                        <button key={size} type="button" onClick={() => toggleSize(size)} aria-pressed={on} className={`min-w-12 sm:min-w-14 ${choiceClass(on)}`}>
                          {on && <Check className="h-3 w-3" />}
                          {size}
                        </button>
                      );
                    })}
                  </div>
              <div className="mt-3 flex items-end gap-2 border-t border-[#E9E5DC] pt-3">
                <div className="min-w-0 flex-1 sm:w-48 sm:flex-none">
                  <label className="block text-[11px] font-semibold text-[#6E6A63]">Other size</label>
                  <input
                    type="text"
                    value={customSize}
                    onChange={(e) => setCustomSize(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addCustomSize();
                      }
                    }}
                    placeholder="e.g. 42"
                    className="mt-1 h-9 w-full rounded-lg border border-[#DED9D0] bg-[#F7F5F2] px-2.5 text-xs text-[#111111]"
                  />
                </div>
                <button
                  type="button"
                  onClick={addCustomSize}
                  className="inline-flex h-9 items-center gap-1 rounded-full border border-[#DED9D0] px-3.5 text-[11px] font-semibold text-[#111111] hover:border-[#0F7A56]"
                >
                  <Plus className="h-3 w-3" />
                  Add size
                </button>
              </div>
                  {sizeError && (
                    <p role="alert" className="mt-2 text-xs font-semibold text-red-700">{sizeError}</p>
                  )}
                </>
              )}
            </div>
          </Section>

            {/* Stock grid */}
            {selectedSizes.length > 0 && selectedColors.length > 0 ? (
              <div className={`${cardClass} border-[#E9E5DC]`}>
                <CardTitle title="How many do you have?" hint="We filled in a number. Change it to what is in stock." />
                <div className="mt-3 overflow-x-auto">
                  <div
                    className="grid w-max gap-2"
                    style={{
                      gridTemplateColumns: `4rem repeat(${selectedColors.length}, minmax(6rem, 1fr))`,
                    }}
                  >
                    <div />
                    {selectedColors.map((color) => {
                      const option = colorOptions.find((o) => sameText(o.name, color));
                      return (
                        <div
                          key={color}
                          className="flex items-center gap-1.5 text-[11px] font-semibold text-[#111111]"
                        >
                          <span
                            className="h-3 w-3 rounded-full border border-black/15"
                            style={{ backgroundColor: option?.colorHex }}
                          />
                          {color}
                        </div>
                      );
                    })}

                    {selectedSizes.map((size) => (
                      <div key={size} className="contents">
                        <div className="flex items-center text-xs font-bold text-[#111111]">
                          {size}
                        </div>
                        {selectedColors.map((color) => {
                          const cell = variants.find(
                            (v) => sameText(v.size, size) && sameText(v.color, color),
                          );
                          if (!cell) return <div key={color} />;
                          return (
                            <input
                              key={color}
                              type="number"
                              min={0}
                              value={cell.stock}
                              aria-label={`Stock for ${size} ${color}`}
                              onChange={(e) => patchVariant(cell.key, { stock: e.target.value })}
                              className="h-11 w-full rounded-lg border border-[#DED9D0] bg-white px-2.5 text-center text-base font-semibold text-[#111111] focus:border-[#0F7A56] focus:outline-none sm:text-sm"
                            />
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <p className="rounded-2xl border border-dashed border-[#DED9D0] p-4 text-center text-xs text-[#6E6A63]">
                Pick at least one colour and one size to set stock.
              </p>
            )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Section field="name" error={fieldError}>
                <label htmlFor="product-name" className={labelClass}>Product Name *</label>
                <input
                  id="product-name"
                  aria-describedby="product-name-tip"
                  type="text"
                  value={productName}
                  onChange={(e) => patchDraft({ name: e.target.value, nameEdited: true })}
                  placeholder="e.g. Men's black chinos trousers"
                  className={inputClass}
                />
                <p id="product-name-tip" className={tipClass}>Filled in from your choices. You can change it.</p>
              </Section>
            </div>

            <div className={picksState ? undefined : "sm:col-span-2"}>
              <Section field="price" error={fieldError}>
                <label htmlFor="product-price" className={labelClass}>Price *</label>
                <div className="relative">
                  <span aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 mt-[3px] -translate-y-1/2 text-base font-bold text-[#6E6A63]">₦</span>
                  <input
                    id="product-price"
                    type="number"
                    inputMode="numeric"
                    min={500}
                    value={draft.priceNaira}
                    onChange={(e) => patchDraft({ priceNaira: e.target.value })}
                    placeholder="15000"
                    className={`${inputClass} pl-8 font-bold`}
                  />
                </div>
                {price >= 500 && <p className={tipClass}>{formatNaira(nairaToKobo(price))}</p>}
              </Section>
            </div>

            {/* Sellers' items take the state from their profile, so there is nothing to show them. */}
            {picksState && (
              <Section field="state" error={fieldError}>
                <label htmlFor="product-state" className={labelClass}>Item location *</label>
                <select
                  id="product-state"
                  required
                  value={draft.state}
                  onChange={(e) => patchDraft({ state: e.target.value })}
                  aria-describedby="product-state-hint"
                  className={`${inputClass} font-semibold`}
                >
                  <option value="" disabled>
                    Choose a state
                  </option>
                  {NIGERIAN_STATES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <p id="product-state-hint" className="mt-1.5 text-xs text-[#6E6A63]">
                  Buyers see this, and it sets the delivery fee.
                </p>
              </Section>
            )}
          </div>

          {(showDiscount || !sellerMode) && (
            <details
              open={moreOpen}
              onToggle={(e) => setMoreOpen(e.currentTarget.open)}
              className={`${cardClass} border-[#E9E5DC]`}
            >
              <summary className="cursor-pointer text-sm font-semibold text-[#111111]">
                More options{sellerMode ? " (discount)" : ""}
              </summary>
              <div className="mt-3 grid gap-4 sm:grid-cols-3">
                <div className="sm:col-span-3 empty:hidden">
            {showDiscount && (
              <div data-field="discount" role="group" aria-label="Discount" className="rounded-xl border border-[#E9E5DC] bg-white p-3">
                <p className={labelClass}>Discount (optional)</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {discountOptions.map((option) => {
                    const on = draft.discountChoice === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => patchDraft({ discountChoice: option.id })}
                        className={`h-10 rounded-full border px-4 text-xs font-semibold transition ${
                          on ? "border-brand bg-brand text-white" : "border-[#DED9D0] bg-white text-[#111111] hover:border-[#0F7A56]"
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>

                {draft.discountChoice === "custom" && (
                  <div className="mt-3 flex flex-wrap items-end gap-4">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#6E6A63]">Percent off (1 to 90)</label>
                      <input
                        type="number"
                        min={1}
                        max={90}
                        value={draft.discountPercentInput}
                        onChange={(e) => patchDraft({ discountPercentInput: e.target.value })}
                        className="mt-1 h-9 w-28 rounded-lg border border-[#DED9D0] bg-[#F7F5F2] px-2.5 text-xs text-[#111111]"
                      />
                    </div>
                    <div>
                      <p className="block text-[11px] font-semibold text-[#6E6A63]">Tag colour</p>
                      <div className="mt-1 flex flex-wrap gap-2">
                        {DISCOUNT_TAG_COLORS.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            aria-label={`Tag colour ${c.name}`}
                            aria-pressed={draft.discountColor === c.id}
                            onClick={() => patchDraft({ discountColor: c.id })}
                            className={`h-7 w-7 rounded-full border border-black/15 transition ${
                              draft.discountColor === c.id ? "ring-2 ring-[#111111] ring-offset-2" : ""
                            }`}
                            style={{ backgroundColor: c.bg }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {discountPreview && (
                  <p className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#4D4942]">
                    Shoppers see
                    <span className="font-bold text-[#0B5A40]">{formatNaira(discountPreview.saleKobo)}</span>
                    <span className="text-[#9E9990] line-through">{formatNaira(discountPreview.normalKobo)}</span>
                    <DiscountTag percent={discountPreview.percent} color={discountPreview.color} />
                  </p>
                )}
                {fieldError?.field === "discount" && (
                  <p role="alert" className="mt-2 text-sm font-semibold text-red-700">{fieldError.message}</p>
                )}
                <p className="mt-2 text-[11px] text-[#6E6A63]">
                  A discount covers every size and colour, so size prices are not used with one.
                </p>
              </div>
            )}

                </div>

                {!sellerMode && (
                  <>
                    <div>
                      <label htmlFor="product-likes" className={labelClass}>Starting Likes</label>
                      <input
                        id="product-likes"
                        type="number"
                        min={0}
                        value={draft.likeBoost}
                        onChange={(e) => patchDraft({ likeBoost: e.target.value })}
                        placeholder="0"
                        className={inputClass}
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label htmlFor="product-tags" className={labelClass}>Tags (comma separated)</label>
                      <input
                        id="product-tags"
                        type="text"
                        value={draft.tags}
                        onChange={(e) => patchDraft({ tags: e.target.value })}
                        placeholder="silk, midi, office"
                        className={inputClass}
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label htmlFor="product-description" className={labelClass}>Description</label>
                      <textarea
                        id="product-description"
                        aria-describedby="product-description-tip"
                        rows={3}
                        value={draft.description}
                        onChange={(e) => patchDraft({ description: e.target.value })}
                        placeholder="e.g. Soft cotton chinos in black, slim fit with two back pockets. Good for work or church."
                        className="mt-1 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-3 py-2 text-sm text-[#111111] focus:border-[#0F7A56] focus:bg-white focus:ring-2 focus:ring-[#0F7A56]/20 focus:outline-none"
                      />
                      <p id="product-description-tip" className={tipClass}>
                        Say the material, colour, fit and when to wear it. This helps buyers decide and helps Google show your product.
                      </p>
                    </div>

            <div className="flex flex-wrap items-center gap-5 sm:col-span-3">
              {(
                [
                  ["isPublished", "Published"],
                  ["featured", "Featured"],
                  ["isNewArrival", "New arrival"],
                ] as const
              ).filter(([key]) => key !== "isPublished" || !needsApproval).map(([key, label]) => (
                <label
                  key={key}
                  className="inline-flex items-center gap-2 text-xs font-semibold text-[#111111]"
                >
                  <input
                    type="checkbox"
                    checked={draft[key]}
                    onChange={(e) => patchDraft({ [key]: e.target.checked })}
                    className="h-4 w-4 accent-brand"
                  />
                  {label}
                </label>
              ))}
            </div>
                  </>
                )}
              </div>
            </details>
          )}
          </div>

          <aside className="hidden lg:sticky lg:top-20 lg:block">
            <div className={`${cardClass} border-[#E9E5DC]`}>
              <div className="relative aspect-square overflow-hidden rounded-xl bg-[#EFEDE8]">
                {photos[0]?.url ? (
                  <Image src={photos[0].url} alt="" fill unoptimized sizes="260px" className="object-cover" />
                ) : (
                  <span className="flex h-full items-center justify-center text-[#9E9990]">
                    <ImagePlus className="h-10 w-10" aria-hidden />
                  </span>
                )}
              </div>
              <p className="mt-3 font-sans text-sm font-bold break-words text-[#111111]">{productName || "Your product"}</p>
              <p className="text-lg font-extrabold text-[#0B5A40]">{price >= 500 ? formatNaira(nairaToKobo(price)) : "₦ —"}</p>
              <ul className="mt-3 space-y-1 border-t border-[#F0EDE7] pt-3">
                {checklist.map((item) => (
                  <li key={item.label}>
                    <button
                      type="button"
                      onClick={(e) => showField(e.currentTarget.form, item.field)}
                      className={`flex w-full items-center gap-2 py-0.5 text-left text-sm ${item.done ? "text-[#0B5A40]" : "text-[#6E6A63] hover:text-[#111111]"}`}
                    >
                      {item.done ? <Check className="h-4 w-4" aria-hidden /> : <Circle className="h-4 w-4" aria-hidden />}
                      {item.label}
                      <span className="sr-only">{item.done ? " done" : " still needed"}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {saveError && (
                <p role="alert" className="mt-3 text-xs font-semibold text-red-700">
                  {saveError}
                </p>
              )}
              <button type="submit" disabled={isSaving} className={`${saveClass} mt-3 w-full`}>
                {saveLabel}
              </button>
              <button type="button" onClick={closeForm} className={`${cancelClass} mt-2 w-full`}>
                Cancel
              </button>
            </div>
          </aside>
          </div>

          {/* Phones and tablets: Save stays within reach, above the bottom menu. */}
          <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] z-20 mt-4 rounded-2xl border border-[#E4E0D8] bg-white/95 p-3 shadow-[0_8px_30px_rgba(17,17,17,0.16)] backdrop-blur lg:hidden">
            <p className={`mb-2 text-xs font-semibold ${saveError ? "text-red-700" : leftToDo === 0 ? "text-[#0B5A40]" : "text-[#6E6A63]"}`}>
              {saveError ?? (leftToDo === 0 ? "Ready to save" : `${leftToDo} ${leftToDo === 1 ? "thing" : "things"} left to fill`)}
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={closeForm} className={cancelClass}>
                Cancel
              </button>
              <button type="submit" disabled={isSaving} className={`${saveClass} flex-1`}>
                {saveLabel}
              </button>
            </div>
          </div>
        </form>
    );

  if (onDone) return renderForm();

  return (
    <div className="space-y-6">
      <Stagger className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StaggerItem className="h-full">
          <DashStat label="All products" value={products.length} hint="Show everything" icon={Package} tone="plain" onClick={clearFilters} />
        </StaggerItem>
        <StaggerItem className="h-full">
          <DashStat label="Published" value={countView("published")} hint="Visible in the shop" icon={Eye} tone="plain" selected={view === "published"} onClick={() => toggleView("published")} />
        </StaggerItem>
        <StaggerItem className="h-full">
          <DashStat label="Low stock" value={countView("low")} hint={`A size or colour has ${LOW_STOCK} or fewer`} icon={AlertTriangle} tone={sellerMode ? "plain" : "attention"} selected={view === "low"} onClick={() => toggleView("low")} />
        </StaggerItem>
        <StaggerItem className="h-full">
          <DashStat
            label="Awaiting review"
            value={countView("pending")}
            hint={sellerMode ? "Being checked by the store" : "Products to approve"}
            icon={BadgeCheck}
            tone={sellerMode ? "plain" : "attention"}
            selected={view === "pending"}
            onClick={() => toggleView("pending")}
          />
        </StaggerItem>
      </Stagger>

      {/* Toolbar */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E9E5DC] bg-surface p-4 sm:flex-row sm:items-center">
        <div className="-mx-4 flex min-w-0 items-center gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
          <button
            type="button"
            onClick={() => setCategoryFilter("all")}
            className={`h-10 shrink-0 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition ${
              categoryFilter === "all"
                ? "bg-brand text-white"
                : "bg-white text-[#111111] ring-1 ring-[#DED9D0] ring-inset hover:ring-brand"
            }`}
          >
            All ({products.length})
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => setCategoryFilter(cat.slug)}
              className={`h-10 shrink-0 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition ${
                categoryFilter === cat.slug
                  ? "bg-brand text-white"
                  : "bg-white text-[#111111] ring-1 ring-[#DED9D0] ring-inset hover:ring-brand"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 sm:w-52">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#6E6A63]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products..."
              className="h-11 w-full rounded-full border border-[#DED9D0] bg-[#F7F5F2] pr-3 pl-9 text-base sm:text-sm text-[#111111] focus:border-[#0F7A56] focus:bg-white focus:outline-none"
            />
          </div>

          {isFormOpen ? (
            <button
              type="button"
              onClick={closeForm}
              className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand-hover"
            >
              <X className="h-3.5 w-3.5" />
              Close
            </button>
          ) : (
            <Link
              href={addHref}
              className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand-hover"
            >
              <Plus className="h-3.5 w-3.5" />
              Add product
            </Link>
          )}
        </div>
      </div>

      {(unlabelledCount > 0 || view === "unlabelled") && (
        <div className="flex flex-col gap-3 rounded-2xl border border-[#F2D58A] bg-[#FFF9EA] p-4 text-[#6B4300] sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold">
              {unlabelledCount === 0
                ? "Every product is labelled"
                : `${unlabelledCount} ${unlabelledCount === 1 ? "product needs" : "products need"} a women or men label`}
            </p>
            <p className="mt-0.5 text-xs">
              {unlabelledCount === 0
                ? "Buyers can now filter all of them."
                : "Until then, buyers do not see them under Women or Men. Tap Women, Men or Unisex on each one."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => toggleView("unlabelled")}
            className="h-10 shrink-0 rounded-full bg-[#6B4300] px-5 text-xs font-semibold text-white transition hover:bg-[#875600]"
          >
            {view === "unlabelled" ? "Show all products" : "Label them now"}
          </button>
        </div>
      )}
      {onToggleGoogle && (offGoogleCount > 0 || view === "offGoogle") && (
        <div className="flex flex-col gap-3 rounded-2xl border border-[#CBE9DD] bg-[#EFFAF5] p-4 text-[#0B3D2E] sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold">
              {offGoogleCount === 0 ? "Every live product is on Google" : `${offGoogleCount} live ${offGoogleCount === 1 ? "product is" : "products are"} not on Google`}
            </p>
            <p className="mt-0.5 text-xs">
              Check the name, photos and description, then tap “Show on Google”. Shoppers can buy these products either way.
            </p>
          </div>
          <button
            type="button"
            onClick={() => toggleView("offGoogle")}
            className="h-10 shrink-0 rounded-full bg-brand px-5 text-xs font-semibold text-white transition hover:bg-brand-hover"
          >
            {view === "offGoogle" ? "Show all products" : "Not on Google"}
          </button>
        </div>
      )}
      {labelError && (
        <p role="alert" className="text-xs text-red-700">
          {labelError}
        </p>
      )}

      {/* Add / Edit product form */}
      {renderForm()}

      {/* Products & Inline Size x Color Stock Matrix */}
      <div className="space-y-4">
        {filteredProducts.map((product) => {
          const isExpanded = expandedProductId === product.id;
          const totalStock = getProductTotalStock(product);
          const audience = productAudience(product);
          const listDiscount = productDiscount(product, product.priceKobo);

          return (
            <div
              key={product.id}
              className={`overflow-hidden rounded-2xl border bg-surface transition ${isExpanded ? "border-[#9FD4BF]" : "border-[#E9E5DC] hover:border-[#9FD4BF]"}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
                <div className="flex min-w-0 items-center gap-4">
                  <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-xl bg-[#EFEDE8]">
                    <Image
                      src={
                        product.images[0]?.url ||
                        "/images/placeholder-product.svg"
                      }
                      alt={product.name}
                      fill
                      sizes="64px"
                      className="object-cover"
                    />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#111111]">
                      {product.name}
                    </p>
                    {!sellerMode && (
                      product.sellerId && sellerNames[product.sellerId] ? (
                        <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                          <VerifiedBadge size={14} />
                          {sellerNames[product.sellerId]}
                        </p>
                      ) : (
                        <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600">
                          <VerifiedBadge size={14} />
                          9ja Boutique Stores Admin
                        </p>
                      )
                    )}
                    <p className="text-xs text-[#6E6A63]">
                      <span className="font-semibold text-[#111111]">{formatNaira(product.priceKobo)}</span>
                      {listDiscount && (
                        <>
                          {" "}
                          <span className="text-[#9E9990] line-through">{formatNaira(listDiscount.originalKobo)}</span>{" "}
                          <DiscountTag percent={listDiscount.percent} color={listDiscount.color} />
                        </>
                      )}{" "}
                      · {CATEGORY_NAME[product.category] ?? product.category} ·{" "}
                      {audience && !categoryAudience(product.category) && `${AUDIENCE_LABEL[audience]} · `}
                      {product.productType && `${productTypeName(product.productType)} · `}
                      <span className={`font-semibold ${totalStock === 0 ? "text-rose-700" : "text-[#111111]"}`}>
                        {totalStock === 0 ? "Out of stock" : `${totalStock} in stock`}
                      </span>
                    </p>
                    {!audience && (
                      <div role="group" aria-label={`Who is ${product.name} for?`} className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-semibold text-[#6B4300]">Who is it for?</span>
                        {AUDIENCE_OPTIONS.map((option) => (
                          <button
                            key={option}
                            type="button"
                            disabled={labellingId === product.id}
                            onClick={() => void labelProduct(product.id, { audience: option })}
                            className="h-8 rounded-full border border-[#F2D58A] bg-[#FFF9EA] px-3 text-xs font-semibold text-[#6B4300] transition hover:border-[#6B4300] disabled:opacity-50"
                          >
                            {AUDIENCE_LABEL[option]}
                          </button>
                        ))}
                      </div>
                    )}
                    {product.category === "accessories" && !product.productType && (
                      <label className="mt-2 flex items-center gap-2 text-xs font-semibold text-[#6B4300]">
                        Type
                        <select
                          value=""
                          disabled={labellingId === product.id}
                          onChange={(e) => void labelProduct(product.id, { productType: e.target.value as ProductType })}
                          aria-label={`Type of ${product.name}`}
                          className="h-8 rounded-full border border-[#F2D58A] bg-[#FFF9EA] px-3 text-xs font-semibold text-[#6B4300]"
                        >
                          <option value="" disabled>
                            Choose a type
                          </option>
                          {typesForCategory("accessories").map((t) => (
                            <option key={t.slug} value={t.slug}>
                              {t.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {product.reviewStatus && (
                      <span
                        className={`mt-1 inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          product.reviewStatus === "approved"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : product.reviewStatus === "rejected"
                              ? "border-red-200 bg-red-50 text-red-700"
                              : "border-amber-200 bg-amber-50 text-amber-700"
                        }`}
                      >
                        {REVIEW_LABEL[product.reviewStatus]}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* A product waiting for review goes live with Approve, so its review label always matches. */}
                  {(product.reviewStatus === "approved" || (!sellerMode && !product.reviewStatus)) && (
                  <button
                    type="button"
                    onClick={() => onTogglePublished(product.id)}
                    className={`inline-flex items-center gap-1.5 h-10 rounded-full border px-3 text-xs font-semibold transition ${
                      product.isPublished
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-[#DED9D0] bg-[#F7F5F2] text-[#6E6A63]"
                    }`}
                  >
                    {product.isPublished ? (
                      <>
                        <Eye className="h-3.5 w-3.5" />
                        Published
                      </>
                    ) : (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        Hidden
                      </>
                    )}
                  </button>
                  )}

                  {onToggleGoogle && product.isPublished && (
                    <button
                      type="button"
                      onClick={() => onToggleGoogle(product.id)}
                      aria-pressed={isOnGoogle(product)}
                      title={isOnGoogle(product) ? "Tap to take this product off Google" : undefined}
                      className={`inline-flex items-center gap-1.5 h-10 rounded-full border px-3 text-xs font-semibold transition ${
                        isOnGoogle(product)
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-[#DED9D0] text-[#111111] hover:border-[#0F7A56]"
                      }`}
                    >
                      <Globe className="h-3.5 w-3.5" aria-hidden />
                      {isOnGoogle(product) ? "On Google" : "Show on Google"}
                    </button>
                  )}

                  {onReviewProduct && (product.reviewStatus === "pending" || product.reviewStatus === "rejected") && (
                    <>
                      <button
                        type="button"
                        onClick={() => review(product.id, "approved")}
                        className="inline-flex items-center gap-1.5 h-10 rounded-full bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand-hover"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve
                      </button>
                      {product.reviewStatus === "pending" && (
                        <button
                          type="button"
                          onClick={() => review(product.id, "rejected")}
                          className="inline-flex items-center gap-1.5 h-10 rounded-full border border-red-200 px-4 text-sm font-semibold text-red-700 transition hover:border-red-400"
                        >
                          <X className="h-3.5 w-3.5" />
                          Reject
                        </button>
                      )}
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => openEditForm(product)}
                    className="inline-flex items-center gap-1.5 h-10 rounded-full border border-[#DED9D0] px-3.5 text-xs font-semibold text-[#111111] hover:border-[#0F7A56]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedProductId(isExpanded ? "" : product.id)
                    }
                    aria-expanded={isExpanded}
                    className="inline-flex items-center gap-1.5 h-10 rounded-full bg-[#EFFAF5] px-3.5 text-xs font-semibold text-[#0B5A40] transition hover:bg-[#CBE9DD]"
                  >
                    {isExpanded ? "Hide stock" : "Manage stock"}
                    <ChevronDown className={`h-3.5 w-3.5 transition-transform ${isExpanded ? "rotate-180" : ""}`} aria-hidden />
                  </button>
                </div>
              </div>

              {isExpanded && (
                <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="border-t border-[#CBE9DD] bg-[#EFFAF5] p-4 sm:p-5">
                  <p className="text-xs font-semibold text-[#111111]">
                    Stock for each size and colour
                  </p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {product.variants.map((variant) => (
                      <div
                        key={variant.sku}
                        className="flex items-center justify-between rounded-xl border border-[#E9E5DC] bg-white px-3.5 py-2.5"
                      >
                        <div>
                          <div className="flex items-center gap-2 text-xs font-bold text-[#111111]">
                            <span
                              className="h-3 w-3 rounded-full border border-black/15"
                              style={{ backgroundColor: variant.colorHex }}
                            />
                            <span>
                              {variant.color} · Size {variant.size}
                            </span>
                          </div>
                          <p className="mt-0.5 font-mono text-[10px] text-[#6E6A63]">
                            {variant.sku}
                          </p>
                        </div>

                        <div className="inline-flex items-center gap-1 rounded-lg border border-[#DED9D0] p-0.5">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateVariantStock(
                                product.id,
                                variant.sku,
                                variant.stock - 1,
                              )
                            }
                            disabled={variant.stock <= 0}
                            className="flex h-10 w-10 items-center justify-center rounded-md text-[#111111] hover:bg-[#F6FAF8] disabled:opacity-30"
                            aria-label={`Decrease stock for ${variant.sku}`}
                          >
                            <span className="text-xs font-bold">−</span>
                          </button>
                          <span className={`min-w-7 rounded-md px-1.5 py-1 text-center text-xs font-bold ${variant.stock === 0 ? "bg-rose-100 text-rose-800" : variant.stock <= LOW_STOCK ? "bg-amber-100 text-amber-900" : "text-[#111111]"}`}>
                            {variant.stock}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateVariantStock(
                                product.id,
                                variant.sku,
                                variant.stock + 1,
                              )
                            }
                            className="flex h-10 w-10 items-center justify-center rounded-md text-[#111111] hover:bg-[#F6FAF8]"
                            aria-label={`Increase stock for ${variant.sku}`}
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </div>
          );
        })}
        {filteredProducts.length === 0 &&
          (products.length === 0 ? (
            <DashEmpty text="No products yet. Tap Add product to post the first one." />
          ) : (
            <div className="space-y-3 text-center">
              <DashEmpty text="No products match these filters." />
              <button type="button" onClick={clearFilters} className="text-xs font-semibold text-[#0B5A40] hover:underline">
                Clear filters
              </button>
            </div>
          ))}
      </div>
    </div>
  );
}
