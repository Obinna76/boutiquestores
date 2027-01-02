"use client";

import Image from "next/image";
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { runWithFeedback } from "@/lib/store/feedback-store";
import { uploadShopFrontImage } from "@/lib/cloudinary/upload";
import { fetchBankOptions, submitSellerApplication, type PaystackBankOption } from "@/lib/sellers/client";
import { SELLER_AGREEMENT, SELLER_AGREEMENT_TITLE, SELLER_AGREEMENT_VERSION } from "@/lib/sellers/agreement";
import { StateSelect } from "@/components/account/AuthModal";
import { sellerApplicationSchema } from "@/lib/sellers/schema";
import { SellRangeFields, type SellRange } from "@/components/sellers/SellRangeFields";
import { aboutYouPartError, EMPTY_ABOUT_YOU } from "@/lib/registration/about-you";
import { useAccountStore } from "@/lib/store/account-store";
import { AboutYouFields, type AboutYouDraft } from "@/components/ui/AboutYouFields";
import { Stepper, StepNav } from "@/components/ui/Stepper";
import { BankAccountFields } from "@/components/partner/BankAccountFields";
import { LiveSelfie } from "@/components/ui/LiveSelfie";
import type { SelfieSubmit } from "@/lib/business/selfie-schema";
import { ErrorLine, PartnerCard, inputClass, labelClass } from "@/components/partner/ui";
import type { ProductImage, Seller } from "@/types/store";

const STEPS = [{ title: "Contact" }, { title: "Business" }, { title: "Payout" }, { title: "Selfie" }];
const LAST_STEP = STEPS.length - 1;

/** A labelled group inside a step, so related fields read as one block. */
function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4">
      <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6E6A63]">{title}</h3>
      {children}
    </section>
  );
}

/** Seller application in short steps. Admin approves each seller before they can post products. */
export function SellerApplyForm({ onSubmitted }: { onSubmitted: (seller: Seller) => void }) {
  const accountEmail = useAccountStore((s) => s.user?.email ?? "");
  const [step, setStep] = useState(0);
  const [about, setAbout] = useState<AboutYouDraft>({ ...EMPTY_ABOUT_YOU, email: accountEmail, sameAsPhone: true });
  const [business, setBusiness] = useState<SellRange & { businessName: string; businessAddress: string; state: string }>({
    businessName: "",
    sells: [],
    sellsFor: [],
    businessAddress: "",
    state: "",
  });
  const [shopFile, setShopFile] = useState<File | null>(null);
  const [bankCode, setBankCode] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [banks, setBanks] = useState<PaystackBankOption[]>([]);
  const [bankLoadError, setBankLoadError] = useState<string | null>(null);
  // The account holder's name as Paystack returned it. Null until the account is checked.
  const [verifiedName, setVerifiedName] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [showAgreement, setShowAgreement] = useState(false);
  const [selfie, setSelfie] = useState<SelfieSubmit | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const aboutValues = { ...about, email: about.email || accountEmail };

  const previewUrl = useMemo(() => (shopFile ? URL.createObjectURL(shopFile) : null), [shopFile]);
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    fetchBankOptions()
      .then(setBanks)
      .catch((err: unknown) => setBankLoadError(err instanceof Error ? err.message : "Could not load banks."));
  }, []);

  /** Checks only the fields on the current step. */
  function checkStep(index: number): string | null {
    if (index === 0) return aboutYouPartError(aboutValues, "reach");
    if (index === 1) {
      const check = sellerApplicationSchema.pick({ businessName: true, sells: true, sellsFor: true, businessAddress: true }).safeParse(business);
      if (!check.success) return check.error.issues[0]?.message ?? "Check your business details.";
      if (!business.state) return "Choose the state your business is in.";
      if (!shopFile) return "Upload a photo of your shop front.";
      return agreed ? null : "Please tick that you agree to the Seller Agreement.";
    }
    if (index === 2) {
      const bank = sellerApplicationSchema.pick({ bankCode: true, accountNumber: true }).safeParse({ bankCode, accountNumber });
      if (!bank.success) return bank.error.issues[0]?.message ?? "Check your bank details.";
      return verifiedName ? null : "Wait for your account name to appear, or correct the bank and account number.";
    }
    if (index === 3) return selfie ? null : "Take your live selfie to continue.";
    return null;
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const problem = checkStep(step);
    if (problem) {
      setError(problem);
      return;
    }
    if (step < LAST_STEP) {
      setStep(step + 1);
      return;
    }
    void send();
  }

  async function send() {
    if (!shopFile || !selfie) return;
    const bankName = banks.find((b) => b.code === bankCode)?.name ?? "";
    const draft = {
      phone: aboutValues.phone,
      whatsappNumber: aboutValues.whatsappNumber,
      ...business,
      bankCode,
      bankName,
      accountNumber,
      selfie,
    };
    const check = sellerApplicationSchema
      .omit({ shopFrontImage: true, agreementAccepted: true })
      .safeParse(draft);
    if (!check.success) {
      setError(check.error.issues[0]?.message ?? "Check the form and try again.");
      return;
    }

    setBusy(true);
    await runWithFeedback({ processing: "Sending your application…", success: "Application sent", message: "We will contact you once it is reviewed." }, async () => {
      const image: ProductImage = await uploadShopFrontImage(shopFile, check.data.businessName);
      const seller = await submitSellerApplication({
        ...check.data,
        shopFrontImage: { publicId: image.publicId, url: image.url, alt: image.alt },
        agreementAccepted: true,
      });
      onSubmitted(seller);
    });
    setBusy(false);
  }

  return (
    <PartnerCard className="mx-auto max-w-md space-y-6 sm:p-7">
      <Stepper steps={STEPS} current={step} />
      <form onSubmit={handleSubmit} className="space-y-6">
        {step === 0 && <AboutYouFields value={aboutValues} onChange={setAbout} part="reach" emailLocked />}

        {step === 1 && (
          <div className="space-y-7">
            <FormSection title="Business">
              <label className={labelClass}>
                Business name
                <input className={inputClass} value={business.businessName} onChange={(e) => setBusiness({ ...business, businessName: e.target.value })} />
              </label>
              <SellRangeFields value={business} onChange={(range) => setBusiness({ ...business, ...range })} />
              <label className={labelClass}>
                Business address
                <textarea
                  rows={2}
                  className="mt-1.5 w-full rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-4 py-2 text-sm text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                  value={business.businessAddress}
                  onChange={(e) => setBusiness({ ...business, businessAddress: e.target.value })}
                />
              </label>
            </FormSection>

            <FormSection title="Shop">
              <div>
                <span className={labelClass}>State your business is in</span>
                <div className="mt-1.5">
                  <StateSelect value={business.state} onChange={(state) => setBusiness({ ...business, state })} />
                </div>
                <p className="mt-1 text-[11px] text-[#6E6A63]">Your products are sold from this state. You cannot change it after you apply.</p>
              </div>
              <div>
                <span className={labelClass}>Photo of your shop front</span>
                <label className="mt-1.5 flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-[#DED9D0] bg-[#F7F5F2] px-4 py-3 text-xs text-[#6E6A63] hover:border-[#111111]">
                  {shopFile ? <span className="truncate font-semibold text-[#111111]">{shopFile.name}</span> : "Choose an image (max 8 MB)"}
                  <input type="file" accept="image/*" className="sr-only" onChange={(e) => setShopFile(e.target.files?.[0] ?? null)} />
                </label>
                {previewUrl && (
                  <div className="relative mt-3 h-32 w-full overflow-hidden rounded-xl bg-[#EFEDE8]">
                    <Image src={previewUrl} alt="Shop front preview" fill unoptimized sizes="100vw" className="object-cover" />
                  </div>
                )}
              </div>
            </FormSection>

            <div className="rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-4 py-4">
              <label className="flex items-start gap-3 text-xs leading-relaxed text-[#111111]">
                <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[#111111]" />
                <span>I agree to the {SELLER_AGREEMENT_TITLE}.</span>
              </label>
              <button
                type="button"
                onClick={() => setShowAgreement(true)}
                className="mt-2 ml-7 text-xs font-semibold text-[#111111] underline underline-offset-4 hover:text-[#2A2A2A]"
              >
                Read the agreement
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <BankAccountFields
              banks={banks}
              bankLoadError={bankLoadError}
              bankCode={bankCode}
              accountNumber={accountNumber}
              onBankCodeChange={setBankCode}
              onAccountNumberChange={setAccountNumber}
              onVerified={setVerifiedName}
            />
            <p className="text-[11px] text-[#6E6A63]">
              The account name comes from your bank, so it cannot be typed. Payouts go to this account. You can change it later in Settings.
            </p>
          </div>
        )}

        {step === 3 && <LiveSelfie onCaptured={setSelfie} />}

        {showAgreement && (
          <div role="dialog" aria-modal="true" aria-label={SELLER_AGREEMENT_TITLE} className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center">
            <div className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-2xl bg-white shadow-xl">
              <div className="flex items-center justify-between gap-3 border-b border-[#DED9D0] px-5 py-4">
                <p className="text-sm font-semibold text-[#111111]">{SELLER_AGREEMENT_TITLE}</p>
                <button type="button" onClick={() => setShowAgreement(false)} className="h-9 rounded-full border border-[#DED9D0] px-4 text-xs font-semibold text-[#111111] hover:border-[#111111]">
                  Close
                </button>
              </div>
              <div className="space-y-4 overflow-y-auto px-5 py-4 text-xs leading-relaxed text-[#4D4942]">
                {SELLER_AGREEMENT.map((section) => (
                  <section key={section.heading}>
                    <h3 className="font-semibold text-[#111111]">{section.heading}</h3>
                    {section.body.map((paragraph) => (
                      <p key={paragraph} className="mt-1">
                        {paragraph}
                      </p>
                    ))}
                  </section>
                ))}
                <p className="text-[11px] text-[#6E6A63]">Agreement version {SELLER_AGREEMENT_VERSION}</p>
              </div>
            </div>
          </div>
        )}

        <ErrorLine message={error} />
        <StepNav
          onBack={step > 0 ? () => { setError(null); setStep(step - 1); } : undefined}
          nextLabel={step === LAST_STEP ? "Submit application" : "Next"}
          busy={busy}
        />
      </form>
    </PartnerCard>
  );
}
