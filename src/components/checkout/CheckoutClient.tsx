"use client";

import Image from "next/image";
import { saveDeliveryAddress } from "@/lib/firebase/account";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Clock,
  Copy,
  Lock,
  MapPin,
  MessageCircle,
  ShieldCheck,
  ShoppingBag,
  Truck,
  UserRound,
  Wallet,
} from "lucide-react";
import { getClientAuth } from "@/lib/firebase/client";
import { useAccountStore } from "@/lib/store/account-store";
import { STORE_CLOSED_MESSAGE } from "@/lib/constants/store-status";
import { useStoreStatus } from "@/lib/store/store-status";
import { STORE_INFO } from "@/lib/constants/store";
import { useBankTransferDetails } from "@/lib/data/bank-transfer-client";
import { NIGERIAN_STATES, stateName } from "@/lib/constants/nigeria-states";
import { previewDeliveryFeeKobo, useDeliveryTable } from "@/lib/collection/client";
import { selectCartSubtotalKobo, useCartStore } from "@/lib/store/cart-store";
import { fetchWallet, releaseHeldWallet, type WalletSummary } from "@/lib/referrals/client";
import { walletSplit } from "@/lib/wallet/split";
import { saveTrackingSession } from "@/lib/tracking/order-lookup";
import { formatNaira } from "@/lib/utils/currency";
import { buildTransferProofWhatsAppUrl } from "@/lib/utils/whatsapp";
import { checkoutFormSchema, type CheckoutFormValues } from "@/lib/validation/checkout";
import type { FulfillmentType, Order, PaymentMethod } from "@/types/store";
import {
  CheckoutHeader,
  OrderSummary,
  ReviewSection,
  TotalRow,
  type CheckoutStepDef,
} from "@/components/checkout/CheckoutSteps";
import { DashHero } from "@/components/ui/dashboard-cards";
import { DashMotion, FadeSection, Stagger, StaggerItem } from "@/components/ui/motion";

/** Delivery to the buyer's address is the only option, and Paystack the only payment method. */
const FULFILLMENT: FulfillmentType = "delivery";
const PAYMENT: PaymentMethod = "paystack";

/** The longest checkout waits for the address to save before it opens Paystack. */
const ADDRESS_SAVE_WAIT_MS = 3000;

const CONTACT = 0;
const DELIVERY = 1;
const REVIEW = 2;

const STEPS: readonly CheckoutStepDef[] = [
  { title: "Contact", description: "Who should we contact about this order?" },
  { title: "Delivery", description: "Where should we send your order?" },
  { title: "Review", description: "Make sure everything is right, then pay." },
];

type FieldErrors = Partial<Record<keyof CheckoutFormValues, string>>;

/** The form fields each step checks before the buyer can continue. Review checks everything. */
const STEP_FIELDS: Record<number, Array<keyof CheckoutFormValues>> = {
  [CONTACT]: ["fullName", "phone", "email"],
  [DELIVERY]: ["deliveryState", "deliveryAddress", "deliveryNote"],
  [REVIEW]: [],
};

// 16px text on phones stops iOS from zooming in when a field is focused.
const inputClass =
  "mt-1.5 h-12 w-full rounded-xl border border-[#DED9D0] bg-[#FAF8F5] px-4 text-base text-[#111111] transition placeholder:text-[#7D7870] focus:border-[#0F7A56] focus:bg-white focus:ring-2 focus:ring-[#0F7A56]/20 focus:outline-none aria-[invalid=true]:border-rose-500 aria-[invalid=true]:bg-rose-50 sm:text-sm";
const labelClass = "block text-sm font-semibold text-[#111111]";
const hintClass = "mt-1.5 text-xs text-[#6E6A63]";
const errorClass = "mt-1.5 text-xs font-medium text-rose-700";
const primaryButtonClass =
  "inline-flex h-13 w-full items-center justify-center gap-2 rounded-full bg-brand px-7 text-sm font-semibold text-white transition hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F7A56] disabled:opacity-60";
const secondaryButtonClass =
  "inline-flex h-12 items-center justify-center gap-2 rounded-full border border-[#DED9D0] bg-white px-6 text-sm font-semibold text-[#111111] transition hover:border-[#0F7A56] hover:bg-[#EFFAF5]";
const panelClass = "rounded-2xl border border-[#ECE8E1] bg-white p-5 sm:p-6";

function collectErrors(issues: Array<{ path: PropertyKey[]; message: string }>): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of issues) {
    const key = issue.path[0] as keyof CheckoutFormValues | undefined;
    if (key && !errors[key]) errors[key] = issue.message;
  }
  return errors;
}

function pickErrors(errors: FieldErrors, fields: Array<keyof CheckoutFormValues>): FieldErrors {
  return Object.fromEntries(fields.filter((f) => errors[f]).map((f) => [f, errors[f]])) as FieldErrors;
}

/** The earliest step holding one of these errors, so the buyer is sent straight to it. */
function firstStepWithError(errors: FieldErrors): number {
  const order = [CONTACT, DELIVERY, REVIEW];
  return order.find((step) => STEP_FIELDS[step].some((f) => errors[f])) ?? REVIEW;
}

/**
 * The buyer's checkout draft and last confirmation, kept in session storage so a reload does not lose them.
 * Session storage is per tab and is cleared when the tab closes.
 */
const CHECKOUT_STORAGE_KEY = "ogobest-checkout";

interface CheckoutDraft {
  fullName: string;
  phone: string;
  email: string;
  chosenState: string;
  addressDraft: string;
  addressEdited: boolean;
  deliveryNote: string;
  step?: number;
  maxStep?: number;
}

interface CheckoutSaved {
  draft?: CheckoutDraft;
  order?: Order;
}

function readSaved(): CheckoutSaved {
  try {
    const raw = sessionStorage.getItem(CHECKOUT_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CheckoutSaved) : {};
  } catch {
    return {};
  }
}

function writeSaved(value: CheckoutSaved) {
  try {
    sessionStorage.setItem(CHECKOUT_STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Storage can be full or blocked. The checkout still works without it.
  }
}

const emptySubscribe = () => () => {};
function useIsClient(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

interface CheckoutClientProps {
  /** Product id to the state it is sold from now. */
  originStates: Record<string, string | undefined>;
}

export function CheckoutClient({ originStates }: CheckoutClientProps) {
  const isClient = useIsClient();
  const isStoreOpen = useStoreStatus((s) => s.isOpen);
  const items = useCartStore((state) => state.items);
  const subtotalKobo = useCartStore(selectCartSubtotalKobo);
  const clearCart = useCartStore((state) => state.clearCart);

  // Signed-in customers' saved details are used when a field is left empty, and their Contact step is skipped.
  const isSignedIn = useAccountStore((s) => s.status === "signed_in");
  const accountUser = useAccountStore((s) => s.user);
  const accountProfile = useAccountStore((s) => s.profile);
  const savedName = accountProfile?.name || accountUser?.displayName || "";
  const savedPhone = accountProfile?.phone || "";
  const savedEmail = accountProfile?.email || accountUser?.email || "";
  const savedAddress = isSignedIn ? accountProfile?.address || "" : "";

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [chosenState, setChosenState] = useState("");
  const deliveryTable = useDeliveryTable();
  const bankDetails = useBankTransferDetails();
  const deliveryState = chosenState || accountProfile?.state || "";
  // The address starts as the saved one and stays editable for this order. Typing replaces it.
  const [addressDraft, setAddressDraft] = useState("");
  const [addressEdited, setAddressEdited] = useState(false);
  const deliveryAddress = addressEdited ? addressDraft : savedAddress;
  const addressChangedFromSaved = addressEdited && isSignedIn && addressDraft.trim() !== savedAddress.trim();
  const stateChangedFromSaved =
    isSignedIn && Boolean(accountProfile) && deliveryState !== "" && deliveryState !== (accountProfile?.state ?? "");
  const [deliveryNote, setDeliveryNote] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submittedOrder, setSubmittedOrder] = useState<Order | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Index into STEPS (Contact, Delivery, Review) and the furthest index reached.
  const [step, setStep] = useState(CONTACT);
  const [maxStep, setMaxStep] = useState(CONTACT);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const topRef = useRef<HTMLElement>(null);
  const stepMovedRef = useRef(false);

  // Contact is skipped for signed-in customers unless one of its fields needs fixing.
  const contactHasErrors = STEP_FIELDS[CONTACT].some((f) => fieldErrors[f]);
  const currentStep = isSignedIn && step === CONTACT && !contactHasErrors ? DELIVERY : step;
  const visibleSteps = isSignedIn ? STEPS.slice(1) : STEPS;
  const visibleIndex = visibleSteps.indexOf(STEPS[currentStep]);
  const isReview = currentStep === REVIEW;

  // Empty contact fields fall back to the signed-in customer's saved details.
  const resolvedName = fullName.trim() || (isSignedIn ? savedName : "");
  const resolvedPhone = phone.trim() || (isSignedIn ? savedPhone : "");
  const resolvedEmail = email.trim() || (isSignedIn ? savedEmail : "");

  // Restore the draft and last confirmation after mount, so server and browser render the same HTML.
  const restoredRef = useRef(false);
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const saved = readSaved();
      if (saved.draft) {
        const d = saved.draft;
        setFullName(d.fullName);
        setPhone(d.phone);
        setEmail(d.email);
        setChosenState(d.chosenState);
        setAddressDraft(d.addressDraft);
        setAddressEdited(d.addressEdited);
        setDeliveryNote(d.deliveryNote);
        if (typeof d.step === "number") {
          const restored = Math.max(0, Math.min(REVIEW, d.step));
          setStep(restored);
          setMaxStep(Math.max(restored, Math.min(REVIEW, d.maxStep ?? restored)));
        }
      }
      if (saved.order) setSubmittedOrder(saved.order);
      restoredRef.current = true;
    });
    return () => {
      active = false;
    };
  }, []);

  // Save the draft as the buyer types. Nothing is saved before the restore above has run.
  useEffect(() => {
    if (!restoredRef.current) return;
    writeSaved({
      ...readSaved(),
      draft: {
        fullName,
        phone,
        email,
        chosenState,
        addressDraft,
        addressEdited,
        deliveryNote,
        step,
        maxStep,
      },
    });
  }, [fullName, phone, email, chosenState, addressDraft, addressEdited, deliveryNote, step, maxStep]);

  // On a step change, bring the step into view and move focus to its heading for keyboard and screen readers.
  useEffect(() => {
    if (!stepMovedRef.current) return;
    stepMovedRef.current = false;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    topRef.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    headingRef.current?.focus({ preventScroll: true });
  }, [step]);

  const previewFeeKobo = previewDeliveryFeeKobo(
    deliveryTable,
    deliveryState,
    items.map((item) => originStates[item.productId] ?? item.originState),
  );
  const deliveryFeeKobo = previewFeeKobo ?? 0;
  const totalKobo = subtotalKobo + deliveryFeeKobo;

  // Referral wallet. The server works out the same split from the real balance when the order is placed.
  const [wallet, setWallet] = useState<WalletSummary | null>(null);
  const [useWallet, setUseWallet] = useState(true);
  const [releasing, setReleasing] = useState(false);
  const [walletNote, setWalletNote] = useState<string | null>(null);
  const isPartner = useAccountStore((s) => s.isPartner);
  const canUseWallet = isSignedIn && !isPartner;
  useEffect(() => {
    if (!canUseWallet) return;
    let active = true;
    // Checkout works without the wallet, so a failure just hides it.
    fetchWallet()
      .then((result) => active && setWallet(result))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [canUseWallet]);
  const walletBalanceKobo = canUseWallet ? (wallet?.balanceKobo ?? 0) : 0;
  const { walletKobo, dueKobo } = walletSplit(totalKobo, useWallet ? walletBalanceKobo : 0);

  async function getHeldMoneyBack() {
    setReleasing(true);
    setWalletNote(null);
    try {
      const released = await releaseHeldWallet();
      setWallet(await fetchWallet());
      if (released === 0) setWalletNote("That payment is still being processed. Try again in a few minutes.");
    } catch (err) {
      setWalletNote(err instanceof Error ? err.message : "Could not release your wallet money.");
    } finally {
      setReleasing(false);
    }
  }
  const deliveryFeeLabel = !deliveryState
    ? "Choose a state"
    : previewFeeKobo === null
      ? "Calculating…"
      : previewFeeKobo === 0
        ? "Free"
        : formatNaira(previewFeeKobo);
  // Until the fee is known, no amount may be shown as the final price. The server adds the fee either way.
  const feeMissing = deliveryState !== "" && previewFeeKobo === null;
  const walletCoversAll = dueKobo === 0 && !feeMissing;
  const deliveryLabel = `Delivery to ${stateName(deliveryState) || "your state"}`;
  const itemCount = items.reduce((count, item) => count + item.quantity, 0);

  function handleCopy(value: string, key: string) {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    }
  }

  function goToStep(index: number) {
    const next = Math.max(CONTACT, Math.min(REVIEW, index));
    setFieldErrors({});
    setSubmitError(null);
    stepMovedRef.current = true;
    setStep(next);
    setMaxStep((prev) => Math.max(prev, next));
  }

  /** Continue checks only the current step; Pay checks everything and returns to the first problem. */
  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (items.length === 0 || isSubmitting || (isReview && !isStoreOpen)) return;

    const parsed = checkoutFormSchema.safeParse({
      fullName: resolvedName,
      phone: resolvedPhone,
      email: resolvedEmail,
      fulfillmentType: FULFILLMENT,
      deliveryState,
      deliveryAddress: deliveryAddress.trim(),
      deliveryNote,
      paymentMethod: PAYMENT,
    });
    const errors = parsed.success ? {} : collectErrors(parsed.error.issues);

    if (!isReview) {
      const stepErrors = pickErrors(errors, STEP_FIELDS[currentStep]);
      if (Object.keys(stepErrors).length > 0) {
        setFieldErrors(stepErrors);
        return;
      }
      goToStep(currentStep + 1);
      return;
    }

    if (!parsed.success) {
      const target = firstStepWithError(errors);
      goToStep(target);
      setFieldErrors(pickErrors(errors, STEP_FIELDS[target]));
      return;
    }

    setFieldErrors({});
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      // The server re-prices the cart and checks stock; client totals are not trusted.
      // Send the Firebase token when signed in so the order is saved to their account.
      const currentUser = getClientAuth().currentUser;
      const token = currentUser ? await currentUser.getIdToken() : null;
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          form: parsed.data,
          useWallet: walletKobo > 0,
          items: items.map((item) => ({
            productId: item.productId,
            sku: item.sku,
            quantity: item.quantity,
          })),
        }),
      });
      const data = (await response.json()) as { order?: Order; approveUrl?: string; error?: string };
      if (!response.ok || !data.order) {
        setSubmitError(data.error ?? "We could not place your order. Please try again.");
        return;
      }
      // Lets "Track my order" open the order directly, also for guests and after the trip to Paystack.
      saveTrackingSession({ orderCode: data.order.orderCode, phone: parsed.data.phone });
      // A changed address or state is remembered on the account for next time. This must finish before the Paystack redirect,
      // because leaving the page cancels it. A failure or a slow connection never blocks the order.
      if ((addressChangedFromSaved || stateChangedFromSaved) && accountUser) {
        await Promise.race([
          saveDeliveryAddress(accountUser.uid, deliveryAddress, deliveryState).catch(() => undefined),
          new Promise((resolve) => setTimeout(resolve, ADDRESS_SAVE_WAIT_MS)),
        ]);
      }
      if (data.approveUrl) {
        // Paystack: send the buyer to the hosted payment page. The cart is cleared after they return.
        window.location.assign(data.approveUrl);
        return;
      }
      clearCart();
      setSubmittedOrder(data.order);
      // Keep the confirmation for a reload. This replaces the saved draft, which is no longer needed.
      writeSaved({ order: data.order });
    } catch {
      setSubmitError("Network error. Check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  // Confirmation View. Shown only while the cart is empty, so a later new order starts with the form.
  if (submittedOrder && items.length === 0) {
    const transferWhatsAppUrl = buildTransferProofWhatsAppUrl({
      orderCode: submittedOrder.orderCode,
      totalKobo: submittedOrder.totalKobo,
      customerName: submittedOrder.customer.fullName,
    });

    return (
      <main className="bg-surface">
        <section className="mx-auto max-w-4xl px-4 py-4 sm:px-6 sm:py-10 lg:px-10">
          <DashMotion>
            <FadeSection>
              <div className="space-y-5">
                <DashHero
                  as="h1"
                  eyebrow="Order placed"
                  title={`Thank you, ${submittedOrder.customer.fullName}`}
                  subtitle={`Keep your order code with your phone number (${submittedOrder.customer.phone}) to track your order.`}
                />

                {/* Order code */}
                <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#CBE9DD] bg-[#EFFAF5] p-5 sm:flex-row sm:items-center sm:p-6">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0B5A40]">Your order code</p>
                    <p className="mt-1 font-mono text-2xl font-bold break-all text-[#111111]">
                      {submittedOrder.orderCode}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(submittedOrder.orderCode, "orderCode")}
                    className={secondaryButtonClass}
                  >
                    {copiedKey === "orderCode" ? (
                      <Check className="h-4 w-4 text-[#0F7A56]" aria-hidden />
                    ) : (
                      <Copy className="h-4 w-4" aria-hidden />
                    )}
                    {copiedKey === "orderCode" ? "Copied" : "Copy code"}
                  </button>
                </div>

                {/* Payment Method Specific Next Steps */}
                {submittedOrder.paymentMethod === "bank_transfer" && (
                  <div className={panelClass}>
                    <h2 className="font-sans text-lg font-bold text-[#111111]">Complete your bank transfer</h2>
                    <p className="mt-1 text-sm text-[#5D5952]">
                      Transfer <span className="font-bold text-[#111111]">{formatNaira(submittedOrder.totalKobo)}</span>{" "}
                      to the account below and tap the WhatsApp button to send your receipt.
                    </p>

                    <div className="mt-4 grid gap-3 rounded-xl bg-[#F1F7FE] p-4 sm:grid-cols-3">
                      <div>
                        <p className="text-xs text-[#6E6A63]">Bank</p>
                        <p className="mt-0.5 text-sm font-semibold text-[#111111]">{bankDetails.bankName}</p>
                      </div>
                      <div>
                        <p className="text-xs text-[#6E6A63]">Account name</p>
                        <p className="mt-0.5 text-sm font-semibold text-[#111111]">{bankDetails.accountName}</p>
                      </div>
                      <div className="flex items-center justify-between sm:block">
                        <div>
                          <p className="text-xs text-[#6E6A63]">Account number</p>
                          <p className="mt-0.5 font-mono text-sm font-bold text-[#111111]">
                            {bankDetails.accountNumber}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy(bankDetails.accountNumber, "acct")}
                          className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#0B5A40] underline"
                        >
                          {copiedKey === "acct" ? "Copied" : "Copy"}
                        </button>
                      </div>
                    </div>

                    <a
                      href={transferWhatsAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`mt-5 sm:w-auto ${primaryButtonClass}`}
                    >
                      <MessageCircle className="h-4 w-4" />
                      Send transfer proof on WhatsApp
                    </a>
                  </div>
                )}

                {submittedOrder.paymentMethod === "paystack" && (
                  <div className="flex items-start gap-3.5 rounded-2xl border border-[#F5E0AE] bg-[#FFF9EA] p-5 sm:p-6">
                    <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#7A4B00]" aria-hidden />
                    <div>
                      <h2 className="font-sans text-lg font-bold text-[#111111]">
                        {submittedOrder.paymentStatus === "paid" ? "Paid with your wallet" : "Your order is saved"}
                      </h2>
                      <p className="mt-1 text-sm leading-relaxed text-[#5D5952]">
                        The total is{" "}
                        <span className="font-bold text-[#111111]">{formatNaira(submittedOrder.totalKobo)}</span>. Open
                        your order to see its latest payment and delivery status.
                      </p>
                    </div>
                  </div>
                )}

                {submittedOrder.paymentMethod === "pay_on_delivery" && (
                  <div className={panelClass}>
                    <h2 className="font-sans text-lg font-bold text-[#111111]">Pay on delivery</h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#5D5952]">
                      Your order <span className="font-mono font-bold text-[#111111]">{submittedOrder.orderCode}</span>{" "}
                      is confirmed. Pay{" "}
                      <span className="font-bold text-[#111111]">{formatNaira(submittedOrder.totalKobo)}</span> when it
                      is delivered to you.
                    </p>
                  </div>
                )}

                {submittedOrder.paymentMethod === "pay_on_pickup" && (
                  <div className={panelClass}>
                    <h2 className="font-sans text-lg font-bold text-[#111111]">Reserved for in-store pickup</h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#5D5952]">
                      Visit <span className="font-semibold text-[#111111]">{STORE_INFO.address.full}</span> during
                      opening hours ({STORE_INFO.hours.summary}) and share your order code{" "}
                      <span className="font-mono font-bold text-[#111111]">{submittedOrder.orderCode}</span> to pay{" "}
                      <span className="font-bold text-[#111111]">{formatNaira(submittedOrder.totalKobo)}</span> at
                      pickup.
                    </p>
                  </div>
                )}

                {/* Items Summary */}
                <div className={panelClass}>
                  <h2 className="font-sans text-lg font-bold text-[#111111]">Order summary</h2>
                  <ul className="mt-2 divide-y divide-[#ECE8E1]">
                    {submittedOrder.items.map((item) => (
                      <li key={item.sku} className="flex items-center justify-between gap-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="relative h-14 w-12 shrink-0 overflow-hidden rounded-xl bg-[#EFEDE8]">
                            <Image src={item.imageUrl} alt={item.name} fill sizes="48px" className="object-cover" />
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-[#111111]">{item.name}</p>
                            <p className="text-xs text-[#6E6A63]">
                              {item.color} · Size {item.size} × {item.quantity}
                            </p>
                          </div>
                        </div>
                        <span className="text-sm font-semibold text-[#111111]">
                          {formatNaira(item.unitPriceKobo * item.quantity)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <dl className="mt-1 space-y-2.5 border-t border-[#ECE8E1] pt-4 text-sm text-[#5D5952]">
                    <div className="flex justify-between">
                      <dt>Subtotal</dt>
                      <dd className="font-medium text-[#111111]">{formatNaira(submittedOrder.subtotalKobo)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt>{submittedOrder.fulfillmentType === "pickup" ? "In-store pickup" : "Delivery fee"}</dt>
                      <dd className="font-medium text-[#111111]">
                        {submittedOrder.deliveryFeeKobo === 0 ? "Free" : formatNaira(submittedOrder.deliveryFeeKobo)}
                      </dd>
                    </div>
                    {(submittedOrder.walletKobo ?? 0) > 0 && (
                      <div className="flex justify-between font-medium text-[#0B5A40]">
                        <dt>Paid from your wallet</dt>
                        <dd>{formatNaira(submittedOrder.walletKobo ?? 0)}</dd>
                      </div>
                    )}
                    <TotalRow label="Total" totalKobo={submittedOrder.totalKobo} />
                  </dl>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                  <Link
                    href={`/orders/${submittedOrder.id}`}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-white transition hover:bg-brand-hover"
                  >
                    Track this order
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                  <Link href="/shop" className={secondaryButtonClass}>
                    Continue shopping
                  </Link>
                  <Link href="/visit-us" className={secondaryButtonClass}>
                    Store directions and hours
                  </Link>
                </div>
              </div>
            </FadeSection>
          </DashMotion>
        </section>
      </main>
    );
  }

  // Hydrating / Empty Bag State
  if (isClient && items.length === 0) {
    return (
      <main className="bg-surface">
        <section className="mx-auto max-w-2xl px-4 py-10 sm:py-20">
          <DashMotion>
            <FadeSection>
              <div className="rounded-3xl border border-[#CBE9DD] bg-[#EFFAF5] px-6 py-12 text-center">
                <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-brand text-lime">
                  <ShoppingBag className="h-7 w-7" aria-hidden />
                </span>
                <h1 className="mt-5 font-sans text-2xl font-extrabold tracking-tight text-[#111111]">
                  Your bag is empty
                </h1>
                <p className="mx-auto mt-2 max-w-sm text-sm text-[#5D5952]">
                  Add clothes, shoes, bags or accessories you like, then come back here to pay.
                </p>
                <Link
                  href="/shop"
                  className="mt-6 inline-flex h-12 items-center justify-center gap-2 rounded-full bg-brand px-7 text-sm font-semibold text-white transition hover:bg-brand-hover"
                >
                  Start shopping
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </div>
            </FadeSection>
          </DashMotion>
        </section>
      </main>
    );
  }

  return (
    <main className="bg-surface">
      <section ref={topRef} className="mx-auto max-w-7xl scroll-mt-24 px-4 py-3 sm:px-6 sm:py-8 lg:px-10">
        <DashMotion>
          <CheckoutHeader
            steps={visibleSteps}
            current={visibleIndex}
            maxReached={visibleSteps.indexOf(STEPS[Math.max(maxStep, currentStep)])}
            disabled={isSubmitting}
            onSelect={(index) => goToStep(STEPS.indexOf(visibleSteps[index]))}
          />
          <div className="mt-4 grid gap-6 sm:mt-6 lg:grid-cols-12 lg:items-start">
            <div className="min-w-0 space-y-4 lg:col-span-7">
              {/* Phone: the order summary folds away above the step. Review shows it in full instead. */}
              <details className={`group rounded-2xl border border-[#CBE9DD] bg-white lg:hidden ${isReview ? "hidden" : ""}`}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-2xl bg-[#EFFAF5] px-5 py-4 [&::-webkit-details-marker]:hidden">
                  <span className="flex items-center gap-2 text-sm font-semibold text-[#0B5A40]">
                    <ShoppingBag className="h-4 w-4" aria-hidden />
                    <span className="group-open:hidden">Show order summary</span>
                    <span className="hidden group-open:inline">Hide order summary</span>
                    <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden />
                  </span>
                  <span className="text-base font-extrabold text-[#0B5A40]">{formatNaira(dueKobo)}</span>
                </summary>
                <div className="px-5 pb-5">
                  <OrderSummary
                    items={items}
                    subtotalKobo={subtotalKobo}
                    deliveryLabel={deliveryLabel}
                    deliveryFeeLabel={deliveryFeeLabel}
                    totalKobo={totalKobo}
                    walletKobo={walletKobo}
                    feeMissing={feeMissing}
                  />
                </div>
              </details>

              <form
                onSubmit={handleSubmit}
                noValidate
                className="overflow-hidden rounded-2xl border border-[#ECE8E1] bg-white"
              >
                <header className="border-b border-[#ECE8E1] px-5 py-5 sm:px-7">
                  <p className="text-xs font-semibold text-[#0F7A56]">
                    Step {visibleIndex + 1} of {visibleSteps.length}
                  </p>
                  <h2
                    ref={headingRef}
                    tabIndex={-1}
                    className="mt-1 font-sans text-xl font-extrabold tracking-tight text-[#111111] outline-none sm:text-2xl"
                  >
                    {STEPS[currentStep].title}
                  </h2>
                  <p className="mt-1 text-sm text-[#5D5952]">{STEPS[currentStep].description}</p>
                </header>

                <div className="px-5 py-6 sm:px-7">
                  <FadeSection key={currentStep}>
                    {/* Contact */}
                    {currentStep === CONTACT && (
                      <div className="space-y-5">
                        <p className="inline-flex items-center gap-2 rounded-full bg-[#F1F7FE] px-3.5 py-1.5 text-xs font-medium text-[#184F90]">
                          <UserRound className="h-3.5 w-3.5" aria-hidden />
                          Guest checkout. No account needed.
                        </p>

                        <div className="grid gap-4 sm:grid-cols-2">
                          <div className="sm:col-span-2">
                            <label htmlFor="fullName" className={labelClass}>
                              Full name *
                            </label>
                            <input
                              id="fullName"
                              type="text"
                              autoComplete="name"
                              value={fullName}
                              onChange={(e) => setFullName(e.target.value)}
                              placeholder="e.g. Chidinma Okafor"
                              aria-invalid={!!fieldErrors.fullName}
                              aria-describedby={fieldErrors.fullName ? "fullName-error" : undefined}
                              className={inputClass}
                            />
                            {fieldErrors.fullName && (
                              <p id="fullName-error" className={errorClass}>
                                {fieldErrors.fullName}
                              </p>
                            )}
                          </div>

                          <div>
                            <label htmlFor="phone" className={labelClass}>
                              Phone / WhatsApp number *
                            </label>
                            <input
                              id="phone"
                              type="tel"
                              autoComplete="tel"
                              value={phone}
                              onChange={(e) => setPhone(e.target.value)}
                              placeholder="e.g. 0803 123 4567"
                              aria-invalid={!!fieldErrors.phone}
                              aria-describedby="phone-hint"
                              className={inputClass}
                            />
                            <p id="phone-hint" className={hintClass}>
                              {fieldErrors.phone ? (
                                <span className="font-medium text-rose-700">{fieldErrors.phone}</span>
                              ) : (
                                "For delivery updates and order tracking."
                              )}
                            </p>
                          </div>

                          <div>
                            <label htmlFor="email" className={labelClass}>
                              Email address *
                            </label>
                            <input
                              id="email"
                              type="email"
                              autoComplete="email"
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              placeholder="you@example.com"
                              aria-invalid={!!fieldErrors.email}
                              aria-describedby="email-hint"
                              className={inputClass}
                            />
                            <p id="email-hint" className={hintClass}>
                              {fieldErrors.email ? (
                                <span className="font-medium text-rose-700">{fieldErrors.email}</span>
                              ) : (
                                "Your payment receipt is sent here."
                              )}
                            </p>
                          </div>
                        </div>
                        <button type="submit" className={primaryButtonClass}>
                          Continue to {STEPS[currentStep + 1].title.toLowerCase()}
                          <ArrowRight className="h-4 w-4" aria-hidden />
                        </button>
                      </div>
                    )}

                    {/* Delivery */}
                    {currentStep === DELIVERY && (
                      <div className="space-y-5">
                        <div>
                          <label htmlFor="deliveryState" className={labelClass}>
                            Delivery state *
                          </label>
                          <select
                            id="deliveryState"
                            value={deliveryState}
                            onChange={(e) => setChosenState(e.target.value)}
                            aria-invalid={!!fieldErrors.deliveryState}
                            aria-describedby="deliveryState-hint"
                            className={inputClass}
                          >
                            <option value="">Select the state you are delivering to</option>
                            {NIGERIAN_STATES.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                          <p id="deliveryState-hint" className={hintClass}>
                            {fieldErrors.deliveryState ? (
                              <span className="font-medium text-rose-700">{fieldErrors.deliveryState}</span>
                            ) : stateChangedFromSaved ? (
                              "This will also replace the state saved on your account."
                            ) : (
                              "The delivery fee depends on the state."
                            )}
                          </p>
                          <div aria-live="polite">
                            {deliveryState && (
                              <p className="mt-3 flex items-center gap-3 rounded-xl border border-[#D3E3F7] bg-[#F1F7FE] px-4 py-3 text-sm text-[#184F90]">
                                <Truck className="h-5 w-5 shrink-0" aria-hidden />
                                <span className="min-w-0 flex-1">Delivery to {stateName(deliveryState)}</span>
                                <span className="shrink-0 font-bold">{deliveryFeeLabel}</span>
                              </p>
                            )}
                          </div>
                        </div>

                        <div>
                          <label htmlFor="deliveryAddress" className={labelClass}>
                            Street address and landmark *
                          </label>
                          <input
                            id="deliveryAddress"
                            type="text"
                            autoComplete="street-address"
                            value={deliveryAddress}
                            onChange={(e) => {
                              setAddressDraft(e.target.value);
                              setAddressEdited(true);
                            }}
                            placeholder="e.g. 14 Chime Avenue, Ikeja (near the filling station)"
                            aria-invalid={!!fieldErrors.deliveryAddress}
                            aria-describedby="deliveryAddress-hint"
                            className={inputClass}
                          />
                          <p id="deliveryAddress-hint" className={hintClass}>
                            {fieldErrors.deliveryAddress ? (
                              <span className="font-medium text-rose-700">{fieldErrors.deliveryAddress}</span>
                            ) : savedAddress && !addressEdited ? (
                              "From your account. You can change it for this order."
                            ) : addressChangedFromSaved ? (
                              "This will also replace your saved address."
                            ) : (
                              "Include a landmark so the rider finds you easily."
                            )}
                          </p>
                        </div>

                        <div>
                          <label htmlFor="deliveryNote" className={labelClass}>
                            Note for the rider <span className="font-normal text-[#6E6A63]">(optional)</span>
                          </label>
                          <input
                            id="deliveryNote"
                            type="text"
                            value={deliveryNote}
                            onChange={(e) => setDeliveryNote(e.target.value)}
                            placeholder="Preferred bus park, call before arrival, gate code…"
                            className={inputClass}
                          />
                        </div>
                        <button type="submit" className={primaryButtonClass}>
                          Continue to {STEPS[currentStep + 1].title.toLowerCase()}
                          <ArrowRight className="h-4 w-4" aria-hidden />
                        </button>
                      </div>
                    )}

                    {/* Review: the Paystack button sits here, at the end of the last step */}
                    {currentStep === REVIEW && (
                      <Stagger className="space-y-6">
                        <StaggerItem className="divide-y divide-[#ECE8E1]">
                          <ReviewSection title="Deliver to" icon={MapPin} onEdit={() => goToStep(DELIVERY)}>
                            <p className="text-[#111111]">{deliveryAddress}</p>
                            <p>{stateName(deliveryState)}</p>
                            {deliveryNote.trim() && <p>Note for the rider: {deliveryNote.trim()}</p>}
                          </ReviewSection>
                          <ReviewSection title="Contact" icon={UserRound} onEdit={isSignedIn ? undefined : () => goToStep(CONTACT)}>
                            <p className="text-[#111111]">{resolvedName}</p>
                            <p>{resolvedPhone}</p>
                            {resolvedEmail && <p>{resolvedEmail}</p>}
                          </ReviewSection>
                        </StaggerItem>

                        {canUseWallet && wallet && (walletBalanceKobo > 0 || wallet.heldKobo > 0) && (
                          <StaggerItem className="rounded-2xl border border-[#CBE9DD] bg-[#EFFAF5] p-4">
                            {walletBalanceKobo > 0 && (
                              <label className="flex cursor-pointer items-center gap-3.5">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand text-lime">
                                  <Wallet className="h-5 w-5" aria-hidden />
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block text-sm font-bold text-[#111111]">Use my wallet</span>
                                  <span className="block text-sm text-[#4D4942]">
                                    {walletKobo > 0
                                      ? `${formatNaira(walletKobo)} off this order`
                                      : `${formatNaira(walletBalanceKobo)} available`}
                                  </span>
                                </span>
                                <input
                                  type="checkbox"
                                  role="switch"
                                  checked={useWallet}
                                  disabled={isSubmitting}
                                  onChange={(e) => setUseWallet(e.target.checked)}
                                  className="peer sr-only"
                                />
                                <span
                                  aria-hidden
                                  className="relative h-7 w-12 shrink-0 rounded-full bg-[#8A857C] transition peer-checked:bg-[#0F7A56] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#0F7A56] after:absolute after:top-1 after:left-1 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-5"
                                />
                              </label>
                            )}
                            {wallet.heldKobo > 0 && (
                              <div
                                className={`flex flex-wrap items-center gap-3 text-sm text-[#4D4942] ${walletBalanceKobo > 0 ? "mt-4 border-t border-[#CBE9DD] pt-4" : ""}`}
                              >
                                <p className="min-w-0 flex-1 basis-52">
                                  {formatNaira(wallet.heldKobo)} of your wallet is in an order you have not paid for.
                                </p>
                                <button
                                  type="button"
                                  onClick={() => void getHeldMoneyBack()}
                                  disabled={releasing || isSubmitting}
                                  className="h-11 rounded-full border border-[#0F7A56] bg-white px-4 text-sm font-semibold text-[#0B5A40] transition hover:bg-[#EFFAF5] disabled:opacity-60"
                                >
                                  {releasing ? "Checking…" : "Cancel it and use the money"}
                                </button>
                              </div>
                            )}
                            {walletNote && (
                              <p role="alert" className="mt-3 text-sm text-[#111111]">
                                {walletNote}
                              </p>
                            )}
                          </StaggerItem>
                        )}

                        {/* Phone: what is being bought and the full price. On desktop the sidebar shows this. */}
                        <StaggerItem className="border-t border-[#ECE8E1] pt-5 lg:hidden">
                          <h3 className="font-sans text-base font-bold text-[#111111]">
                            {itemCount} {itemCount === 1 ? "item" : "items"}
                          </h3>
                          <OrderSummary
                            items={items}
                            subtotalKobo={subtotalKobo}
                            deliveryLabel={deliveryLabel}
                            deliveryFeeLabel={deliveryFeeLabel}
                            totalKobo={totalKobo}
                            walletKobo={walletKobo}
                            feeMissing={feeMissing}
                          />
                        </StaggerItem>

                        <StaggerItem className="space-y-4">
                          <dl className="hidden lg:block">
                            <TotalRow label="Total to pay" totalKobo={dueKobo} feeMissing={feeMissing} />
                          </dl>

                          {!isStoreOpen && (
                            <p
                              role="status"
                              className="rounded-xl border border-[#F2D58A] bg-[#FFF9EA] px-4 py-3 text-sm text-[#6B4300]"
                            >
                              {STORE_CLOSED_MESSAGE}
                            </p>
                          )}

                          {isStoreOpen && submitError && (
                            <p
                              role="alert"
                              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
                            >
                              {submitError}
                            </p>
                          )}

                          <button type="submit" disabled={isSubmitting || !isStoreOpen} className={primaryButtonClass}>
                            {!isSubmitting && <Lock className="h-4 w-4" aria-hidden />}
                            {isSubmitting
                              ? walletCoversAll
                                ? "Placing your order…"
                                : "Opening Paystack…"
                              : !isStoreOpen
                                ? "Closed for online orders"
                                : walletCoversAll
                                  ? "Pay with my wallet"
                                  : feeMissing
                                    ? "Pay with Paystack"
                                    : `Pay ${formatNaira(dueKobo)} with Paystack`}
                          </button>
                          <p className="text-center text-xs text-[#6E6A63]">
                            {walletCoversAll
                              ? "Your wallet covers this order, so there is nothing else to pay."
                              : "Pay by card, bank transfer or USSD on Paystack's secure page."}
                          </p>
                        </StaggerItem>
                      </Stagger>
                    )}
                  </FadeSection>
                </div>
              </form>
            </div>

            {/* Desktop: order summary beside the steps */}
            <aside className="hidden rounded-2xl border border-[#ECE8E1] bg-white p-6 lg:sticky lg:top-24 lg:col-span-5 lg:block">
              <div className="flex items-center justify-between">
                <h2 className="font-sans text-lg font-bold text-[#111111]">Order summary</h2>
                <span className="rounded-full bg-[#EFFAF5] px-3 py-1 text-xs font-semibold text-[#0B5A40]">
                  {itemCount} {itemCount === 1 ? "item" : "items"}
                </span>
              </div>
              <div className="mt-2">
                <OrderSummary
                  items={items}
                  subtotalKobo={subtotalKobo}
                  deliveryLabel={deliveryLabel}
                  deliveryFeeLabel={deliveryFeeLabel}
                  totalKobo={totalKobo}
                  walletKobo={walletKobo}
                  feeMissing={feeMissing}
                />
              </div>
              <TrustPoints />
            </aside>
            <div className="lg:hidden">
              <TrustPoints />
            </div>
          </div>
        </DashMotion>
      </section>
    </main>
  );
}

/** Short reassurance under the order summary. */
function TrustPoints() {
  return (
    <ul className="space-y-2.5 text-sm text-[#5D5952] lg:mt-5 lg:border-t lg:border-[#ECE8E1] lg:pt-5">
      <li className="flex items-center gap-2.5">
        <ShieldCheck className="h-5 w-5 shrink-0 text-[#0F7A56]" aria-hidden />
        You pay on Paystack&apos;s secure page
      </li>
      <li className="flex items-center gap-2.5">
        <Truck className="h-5 w-5 shrink-0 text-[#184F90]" aria-hidden />
        Track your order and delivery live
      </li>
    </ul>
  );
}
