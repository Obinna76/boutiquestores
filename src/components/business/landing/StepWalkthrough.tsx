"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { PhoneFrame } from "@/components/business/landing/phone";

export interface WalkthroughStep {
  title: string;
  text: string;
  /** The sample phone screen for this step. */
  screen: ReactNode;
}

/** Steps to tap through beside a phone. Plays on its own until the visitor chooses a step. */
export function StepWalkthrough({ steps }: { steps: WalkthroughStep[] }) {
  const [step, setStep] = useState(0);
  const [manual, setManual] = useState(false);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (manual || reduce) return;
    const id = setInterval(() => setStep((s) => (s + 1) % steps.length), 4000);
    return () => clearInterval(id);
  }, [manual, reduce, steps.length]);

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-center">
      <ol className="space-y-2">
        {steps.map((s, i) => (
          <li key={s.title}>
            <button
              type="button"
              onClick={() => {
                setManual(true);
                setStep(i);
              }}
              aria-current={i === step ? "step" : undefined}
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

      <PhoneFrame label={`Step ${step + 1}: ${steps[step].title}`}>{steps[step].screen}</PhoneFrame>
    </div>
  );
}
