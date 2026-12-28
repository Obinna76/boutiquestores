"use client";

import { X } from "lucide-react";
import { NIGERIAN_STATES } from "@/lib/constants/nigeria-states";

/** Pick a state to filter the shop by. "All states" selects an empty id, which clears the filter. */
export function StateSelectModal({
  selectedId,
  onSelect,
  onClose,
}: {
  selectedId: string;
  onSelect: (stateId: string) => void;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="state-select-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-white p-5 shadow-xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 id="state-select-title" className="font-sans text-lg font-bold text-[#111111]">
            Choose a state
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[#111111] transition hover:bg-[#EFFAF5]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-1 text-sm text-[#5D5952]">Show products sold from this state.</p>

        <div className="mt-4 grid max-h-80 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
          {[{ id: "", name: "All states" }, ...NIGERIAN_STATES].map((state) => {
            const isSelected = state.id === selectedId;
            return (
              <button
                key={state.id}
                type="button"
                onClick={() => onSelect(state.id)}
                aria-pressed={isSelected}
                className={`rounded-xl border px-3 py-2.5 text-left text-sm font-semibold transition ${
                  isSelected
                    ? "border-brand bg-brand text-white"
                    : "border-[#ECE8E1] bg-[#FAF8F5] text-[#111111] hover:border-[#0F7A56] hover:bg-[#EFFAF5]"
                }`}
              >
                {state.name}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
