"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { animate, motion, useReducedMotion } from "motion/react";

/** Validated categorical order. Assign by entity, and always show a text label beside the color. */
export const CHART_COLORS = ["#2a78d6", "#1baa7a", "#eda100", "#4a3aa7"] as const;

const compact = new Intl.NumberFormat("en-NG", { notation: "compact", maximumFractionDigits: 1 });

/** Short naira amount for chart axes, e.g. ₦12.5K. */
export function formatNairaCompact(kobo: number): string {
  return `₦${compact.format(kobo / 100)}`;
}

/** Counts up to `value`, and from the old value to the new one when it changes. */
export function AnimatedNumber({ value, format = String }: { value: number; format?: (n: number) => string }) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(0);
  const current = useRef(0);

  useEffect(() => {
    if (reduced) return;
    const controls = animate(current.current, value, {
      duration: 0.7,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (n) => {
        current.current = n;
        setShown(n);
      },
    });
    return () => controls.stop();
  }, [value, reduced]);

  return (
    <>
      <span className="sr-only">{format(value)}</span>
      <span aria-hidden className="tabular-nums">
        {format(reduced ? value : Math.round(shown))}
      </span>
    </>
  );
}

export interface TrendPoint {
  label: string;
  value: number;
  /** Second line of the tooltip, e.g. "3 orders". */
  detail?: string;
}

/** Rounds up to 1, 2, 2.5, 5 or 10 times a power of ten so the axis has clean ticks. */
function niceMax(max: number): number {
  if (max <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(max));
  const step = [1, 2, 2.5, 5, 10].find((m) => m * power >= max) ?? 10;
  return step * power;
}

/** Single-series area chart with a crosshair tooltip. Arrow keys move the crosshair. */
export function TrendChart({
  points,
  ariaLabel,
  formatValue,
  formatTick = formatValue,
}: {
  points: TrendPoint[];
  ariaLabel: string;
  formatValue: (n: number) => string;
  formatTick?: (n: number) => string;
}) {
  const reduced = useReducedMotion();
  const [hovered, setHovered] = useState<number | null>(null);
  const color = CHART_COLORS[1];
  const last = points.length - 1;
  const max = niceMax(Math.max(0, ...points.map((p) => p.value)));
  const empty = points.every((p) => p.value === 0);
  const xy = points.map((p, i) => ({ x: last > 0 ? (i / last) * 100 : 50, y: 100 - (p.value / max) * 100 }));

  let line = xy.length > 0 ? `M ${xy[0].x} ${xy[0].y}` : "";
  for (let i = 1; i < xy.length; i += 1) {
    const mid = (xy[i - 1].x + xy[i].x) / 2;
    line += ` C ${mid} ${xy[i - 1].y}, ${mid} ${xy[i].y}, ${xy[i].x} ${xy[i].y}`;
  }

  const active = hovered !== null && hovered <= last ? hovered : null;
  const labelEvery = Math.ceil(points.length / 7);

  function onMove(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - box.left) / box.width;
    setHovered(Math.max(0, Math.min(last, Math.round(ratio * last))));
  }

  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const step = event.key === "ArrowLeft" ? -1 : 1;
    setHovered((i) => Math.max(0, Math.min(last, (i ?? last) + step)));
  }

  return (
    <div className="flex gap-3">
      <div aria-hidden className="flex h-44 w-11 shrink-0 flex-col justify-between text-right text-[11px] leading-none text-[#6E6A63] tabular-nums sm:h-52">
        {empty ? <span className="mt-auto">{formatTick(0)}</span> : [max, max / 2, 0].map((t) => <span key={t}>{formatTick(t)}</span>)}
      </div>

      <div className="min-w-0 flex-1 pr-3">
        <div
          role="group"
          aria-label={`${ariaLabel}. Use the left and right arrow keys to read each point.`}
          tabIndex={0}
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHovered(null)}
          onBlur={() => setHovered(null)}
          onKeyDown={onKey}
          className="relative h-44 touch-pan-y rounded-sm outline-offset-4 sm:h-52"
        >
          {[0, 50, 100].map((top) => (
            <span key={top} aria-hidden className="absolute inset-x-0 h-px bg-[#ECE8E1]" style={{ top: `${top}%` }} />
          ))}

          {empty ? (
            <p className="absolute inset-0 flex items-center justify-center text-sm text-[#6E6A63]"><span className="bg-white px-3">No sales in this period yet.</span></p>
          ) : (
            <motion.div
              className="absolute -inset-1"
              initial={reduced ? false : { clipPath: "inset(0 100% 0 0)" }}
              animate={{ clipPath: "inset(0 0% 0 0)" }}
              transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            >
              <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-1 h-[calc(100%-0.5rem)] w-[calc(100%-0.5rem)] overflow-visible">
                <path d={`${line} L 100 100 L 0 100 Z`} fill={color} fillOpacity="0.12" />
                <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              </svg>
            </motion.div>
          )}

          {active !== null && !empty && (
            <>
              <span aria-hidden className="pointer-events-none absolute inset-y-0 w-px bg-[#111111]/25" style={{ left: `${xy[active].x}%` }} />
              <span
                aria-hidden
                className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white"
                style={{ left: `${xy[active].x}%`, top: `${xy[active].y}%`, backgroundColor: color }}
              />
            </>
          )}
          {active !== null && (
            <div
              role="status"
              className="pointer-events-none absolute top-0 z-10 rounded-xl bg-brand px-3 py-2 text-xs whitespace-nowrap text-white shadow-lg"
              style={xy[active].x > 50 ? { right: `calc(${100 - xy[active].x}% + 12px)` } : { left: `calc(${xy[active].x}% + 12px)` }}
            >
              <p className="text-white/75">{points[active].label}</p>
              <p className="font-bold">{formatValue(points[active].value)}</p>
              {points[active].detail && <p className="text-white/75">{points[active].detail}</p>}
            </div>
          )}
        </div>

        <div aria-hidden className="relative mt-2 h-4 text-[11px] text-[#6E6A63]">
          {points.map((p, i) =>
            (last - i) % labelEvery === 0 ? (
              <span key={`${p.label}-${i}`} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${xy[i].x}%` }}>
                {p.label}
              </span>
            ) : null,
          )}
        </div>
      </div>
    </div>
  );
}

export interface Segment {
  label: string;
  value: number;
  color: string;
}

/** Share of a whole: one segmented bar, with every count written out beneath it. */
export function SegmentBar({ segments, emptyText }: { segments: Segment[]; emptyText: string }) {
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  return (
    <div>
      <div aria-hidden className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-[#F0EDE7]">
        {segments
          .filter((s) => s.value > 0)
          .map((s) => (
            <motion.span
              key={s.label}
              className="h-full"
              style={{ backgroundColor: s.color, flexBasis: 0 }}
              initial={{ flexGrow: 0 }}
              animate={{ flexGrow: s.value }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            />
          ))}
      </div>
      <dl className="mt-4 divide-y divide-[#F0EDE7] text-sm">
        {segments.map((s) => (
          <div key={s.label} className="flex items-center justify-between gap-3 py-2.5">
            <dt className="flex items-center gap-2.5 text-[#4D4942]">
              <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
              {s.label}
            </dt>
            <dd className="font-bold text-[#111111] tabular-nums">
              {s.value}
              <span className="ml-2 inline-block w-9 text-right text-xs font-medium text-[#6E6A63]">
                {total > 0 ? `${Math.round((s.value / total) * 100)}%` : "–"}
              </span>
            </dd>
          </div>
        ))}
      </dl>
      {total === 0 && <p className="mt-2 text-xs text-[#6E6A63]">{emptyText}</p>}
    </div>
  );
}
