"use client";

import { Check, ChevronDown, X } from "lucide-react";
import type { ReactNode } from "react";

interface ColorDropdownProps {
  options: { name: string; colorHex: string }[];
  selected: string[];
  onToggle: (name: string) => void;
  /** No more colours can be ticked. */
  limitReached: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Shown under the list, for adding a colour that is not in it. */
  children?: ReactNode;
}

/** The phone colour picker: one "Select colour" button that drops down a list to tick. */
export function ColorDropdown({ options, selected, onToggle, limitReached, open, onOpenChange, children }: ColorDropdownProps) {
  const isOn = (name: string) => selected.some((s) => s.toLowerCase() === name.toLowerCase());

  return (
    <div>
      <button
        type="button"
        data-focus
        aria-expanded={open}
        onClick={() => onOpenChange(!open)}
        className="flex h-12 w-full items-center justify-between rounded-xl border border-[#DED9D0] bg-[#F7F5F2] px-3 text-sm font-semibold text-[#111111]"
      >
        {selected.length === 0 ? "Select colour" : `${selected.length} ${selected.length === 1 ? "colour" : "colours"} selected`}
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>

      {open && (
        <div className="mt-2 rounded-xl border border-[#E9E5DC] bg-white p-2">
          <ul className="max-h-72 overflow-y-auto">
            {options.map((option) => {
              const on = isOn(option.name);
              return (
                <li key={option.name}>
                  <button
                    type="button"
                    aria-pressed={on}
                    disabled={!on && limitReached}
                    onClick={() => onToggle(option.name)}
                    className={`flex h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-[#111111] disabled:opacity-40 ${on ? "bg-[#EFFAF5]" : ""}`}
                  >
                    <span className="h-5 w-5 rounded-full border border-black/15" style={{ backgroundColor: option.colorHex }} />
                    {option.name}
                    {on && <Check className="ml-auto h-4 w-4 text-[#0B5A40]" aria-hidden />}
                  </button>
                </li>
              );
            })}
          </ul>
          {children}
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="mt-2 h-11 w-full rounded-full bg-brand text-sm font-semibold text-white"
          >
            Done
          </button>
        </div>
      )}

      {selected.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {selected.map((name) => (
            <button
              key={name}
              type="button"
              aria-label={`Remove ${name}`}
              onClick={() => onToggle(name)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#DED9D0] bg-white px-3 text-xs font-semibold text-[#111111]"
            >
              <span
                className="h-3 w-3 rounded-full border border-black/15"
                style={{ backgroundColor: options.find((o) => o.name.toLowerCase() === name.toLowerCase())?.colorHex }}
              />
              {name}
              <X className="h-3 w-3" aria-hidden />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
