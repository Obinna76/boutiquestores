export const trackButtonClass =
  "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-white transition hover:bg-brand-hover active:scale-[0.98] disabled:opacity-60";

/** A labelled text field for the tracking forms. 16px text on phones stops iOS from zooming in on focus. */
export function TrackField({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  autoComplete,
  code = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  type?: "text" | "tel";
  autoComplete?: string;
  /** For order codes: monospace capitals, with spelling help off. */
  code?: boolean;
}) {
  return (
    <label className="block text-sm font-semibold text-[#111111]">
      {label}
      <input
        type={type}
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete ?? "off"}
        autoCapitalize={code ? "characters" : undefined}
        spellCheck={code ? false : undefined}
        className={`mt-1.5 h-12 w-full rounded-xl border border-[#DED9D0] bg-white px-4 text-base font-normal text-[#111111] transition placeholder:text-[#77726A] focus:border-[#0F7A56] focus:ring-2 focus:ring-[#0F7A56]/25 focus:outline-none sm:text-sm ${
          code ? "font-mono uppercase placeholder:font-body placeholder:normal-case" : ""
        }`}
      />
    </label>
  );
}
