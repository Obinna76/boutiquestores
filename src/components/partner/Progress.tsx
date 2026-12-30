import { Check } from "lucide-react";

/** Where something is on its journey. `done` is how many steps are complete; the next one is highlighted. */
export function Progress({ label, steps, done }: { label: string; steps: string[]; done: number }) {
  return (
    <ol aria-label={label} className="isolate flex">
      {steps.map((step, i) => {
        const complete = i < done;
        const current = i === done;
        return (
          <li key={step} aria-current={current ? "step" : undefined} className="relative flex min-w-0 flex-1 flex-col items-center text-center">
            {i > 0 && <span aria-hidden className={`absolute top-3.5 right-1/2 h-0.5 w-full ${i <= done ? "bg-[#0F7A56]" : "bg-[#E7E3DB]"}`} />}
            <span
              aria-hidden
              className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                complete ? "bg-[#0F7A56] text-white" : current ? "bg-lime text-brand ring-4 ring-lime/30" : "border border-[#DED9D0] bg-white text-[#6E6A63]"
              }`}
            >
              {complete ? <Check className="h-4 w-4" /> : i + 1}
            </span>
            <span className={`mt-2 px-1 text-xs leading-tight ${complete || current ? "font-semibold text-[#111111]" : "text-[#6E6A63]"}`}>
              {step}
              {complete && <span className="sr-only"> (done)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
