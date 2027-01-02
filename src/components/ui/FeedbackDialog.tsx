"use client";

import { Check, LoaderCircle, X } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useRef } from "react";
import { useFeedbackStore } from "@/lib/store/feedback-store";

/** The processing, success and failure screen used everywhere. Mounted once, in the root layout. */
export function FeedbackDialog() {
  const view = useFeedbackStore((s) => s.view);
  const close = useFeedbackStore((s) => s.close);
  const dialog = useRef<HTMLDialogElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const ok = useRef<HTMLButtonElement>(null);
  const kind = view?.kind;

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (!kind) {
      if (element.open) element.close();
      return;
    }
    // A modal dialog sits above every other layer and blocks the page behind it.
    if (!element.open) element.showModal();
    (kind === "processing" ? card.current : ok.current)?.focus();
  }, [kind]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="feedback-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      // Some browsers close on a second Escape whatever the page says.
      onClose={() => {
        if (useFeedbackStore.getState().view?.kind === "processing") dialog.current?.showModal();
        else close();
      }}
      className="m-auto w-[calc(100%-3rem)] max-w-xs rounded-3xl bg-white p-0 text-center shadow-2xl backdrop:bg-black/50"
    >
      {view && (
        <div ref={card} tabIndex={-1} className="flex flex-col items-center px-6 py-8 outline-none">
          {view.kind === "processing" ? (
            <LoaderCircle className="h-16 w-16 animate-spin text-[#0F7A56]" aria-hidden />
          ) : (
            <motion.span
              key={view.kind}
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 320, damping: 18 }}
              className={`flex h-20 w-20 items-center justify-center rounded-full text-white ${view.kind === "success" ? "bg-[#0F7A56]" : "bg-[#9F1239]"}`}
            >
              {view.kind === "success" ? <Check className="h-10 w-10" strokeWidth={3} aria-hidden /> : <X className="h-10 w-10" strokeWidth={3} aria-hidden />}
            </motion.span>
          )}
          <h2 id="feedback-title" role="status" className="mt-5 font-sans text-xl font-extrabold text-[#111111]">
            {view.title}
          </h2>
          {view.message && <p className="mt-2 text-sm break-words text-[#5D5952]">{view.message}</p>}
          {view.kind !== "processing" && (
            <button ref={ok} type="button" onClick={close} className="mt-6 h-12 w-full rounded-full bg-brand text-sm font-bold text-white hover:bg-brand-hover">
              OK
            </button>
          )}
        </div>
      )}
    </dialog>
  );
}
