"use client";

import { useEffect, useState, type ReactNode } from "react";
import { CheckCircle2 } from "lucide-react";

const STEPS = [
  { title: "Register free", text: "Create a business account, add your shop details, bank account and a live selfie." },
  { title: "Post your products", text: "Add photos, sizes, colours, prices and stock. Each product is checked before it goes live." },
  { title: "Get approved", text: "The admin approves your shop. Once approved, your products appear to buyers across Nigeria." },
  { title: "An order comes in", text: "Buyers pay through a secure payment page. You get a notice and pack the item." },
  { title: "Get paid", text: "Your sales minus 5% commission are sent to your bank account." },
];

/** Five steps a seller can tap through. Plays on its own until they choose a step. */
export function Walkthrough() {
  const [step, setStep] = useState(0);
  const [manual, setManual] = useState(false);

  useEffect(() => {
    if (manual) return;
    const id = setInterval(() => setStep((s) => (s + 1) % STEPS.length), 4000);
    return () => clearInterval(id);
  }, [manual]);

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-center">
      <ol className="space-y-2">
        {STEPS.map((s, i) => (
          <li key={s.title}>
            <button
              type="button"
              onClick={() => {
                setManual(true);
                setStep(i);
              }}
              aria-current={i === step}
              className={`w-full rounded-2xl border p-4 text-left transition ${
                i === step ? "border-[#111111] bg-white shadow-sm" : "border-transparent hover:bg-white/60"
              }`}
            >
              <span className="flex items-center gap-3">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    i === step ? "bg-[#0B3D2E] text-lime" : "bg-[#ECE8E1] text-[#4D4942]"
                  }`}
                >
                  {i + 1}
                </span>
                <span className="font-sans text-base font-bold text-[#111111]">{s.title}</span>
              </span>
              {i === step && <span className="mt-2 block pl-11 text-sm text-[#4D4942]">{s.text}</span>}
            </button>
          </li>
        ))}
      </ol>

      <PhoneFrame label={`Step ${step + 1}: ${STEPS[step].title}`}>
        <StepScreen step={step} />
      </PhoneFrame>
    </div>
  );
}

export function PhoneFrame({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div role="img" aria-label={label} className="mx-auto w-[248px] rounded-[2.4rem] border-[10px] border-[#111111] bg-white p-3 shadow-xl">
      <div className="h-[460px] overflow-hidden rounded-[1.6rem] bg-[#FBFAF7]">{children}</div>
    </div>
  );
}

function StepScreen({ step }: { step: number }) {
  if (step === 0) {
    return (
      <Screen title="Create your shop">
        <Field label="Business name" value="Example Boutique" />
        <Field label="State" value="Lagos" />
        <Field label="Bank account" value="•••• 4821 (verified name)" />
        <div className="mt-4 rounded-xl bg-[#0B3D2E] py-3 text-center text-xs font-bold text-white">Submit application</div>
      </Screen>
    );
  }
  if (step === 1) {
    return (
      <Screen title="New product">
        <div className="flex gap-2">
          <div className="h-20 w-20 rounded-xl bg-[#E8D9C4]" />
          <div className="h-20 w-20 rounded-xl bg-[#CFDCCB]" />
          <div className="h-20 w-20 rounded-xl bg-[#D9D3EA]" />
        </div>
        <Field label="Product name" value="Ankara two-piece set" />
        <Field label="Price" value="₦18,500" />
        <Field label="Stock" value="12 pieces" />
        <div className="mt-4 rounded-xl bg-[#111111] py-3 text-center text-xs font-bold text-white">Send for review</div>
      </Screen>
    );
  }
  if (step === 2) {
    return (
      <Screen title="Approval">
        <Card>
          <p className="text-xs font-bold text-[#4D4942]">Your shop</p>
          <p className="mt-1 flex items-center gap-2 text-sm font-bold text-emerald-700">
            <CheckCircle2 className="h-4 w-4" aria-hidden /> Approved
          </p>
        </Card>
        <Card>
          <p className="text-xs font-bold text-[#4D4942]">Product</p>
          <p className="mt-1 text-sm text-[#111111]">Ankara two-piece set · Live</p>
        </Card>
      </Screen>
    );
  }
  if (step === 3) {
    return (
      <Screen title="New order">
        <Card>
          <p className="text-xs text-[#6E6A63]">Order paid</p>
          <p className="mt-1 text-sm font-bold text-[#111111]">Ankara two-piece set × 1</p>
          <p className="text-xs text-[#6E6A63]">Pack and dispatch within 48 hours</p>
        </Card>
        <div className="mt-3 rounded-xl bg-[#F1F7FE] px-3 py-2 text-xs font-semibold text-[#1F5FA8]">Status: Packing</div>
      </Screen>
    );
  }
  return (
    <Screen title="Earnings">
      <Card>
        <p className="text-xs text-[#6E6A63]">Sale ₦18,500 · commission 5%</p>
        <p className="mt-1 text-2xl font-extrabold text-[#0B3D2E]">₦17,575</p>
        <p className="text-xs text-[#6E6A63]">Paid to your bank account</p>
      </Card>
    </Screen>
  );
}

function Screen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex h-full flex-col gap-3 p-4">
      <p className="font-sans text-sm font-extrabold text-[#111111]">{title}</p>
      {children}
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[#E6E1D8] bg-white px-3 py-2">
      <p className="text-[10px] font-semibold text-[#6E6A63]">{label}</p>
      <p className="text-xs text-[#111111]">{value}</p>
    </div>
  );
}

function Card({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-[#E6E1D8] bg-white p-3">{children}</div>;
}
