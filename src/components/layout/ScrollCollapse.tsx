"use client";

import { useEffect, useState, type ReactNode } from "react";

/** Distance from the top of the page below which the row always shows. */
const TOP_THRESHOLD = 40;
/** Minimum scroll movement, in pixels, before the row reacts. Stops flicker from small jitters. */
const MIN_DELTA = 6;

/**
 * Hides its content while the visitor scrolls down and shows it again when they scroll up
 * or return to the top of the page. Hidden content is also made inert so it can't be tabbed to.
 */
export function ScrollCollapse({ children }: { children: ReactNode }) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let lastY = window.scrollY;
    let frame = 0;

    function update() {
      frame = 0;
      const y = window.scrollY;
      if (y < TOP_THRESHOLD) {
        setHidden(false);
        lastY = y;
        return;
      }
      const delta = y - lastY;
      if (Math.abs(delta) < MIN_DELTA) return;
      setHidden(delta > 0);
      lastY = y;
    }

    function onScroll() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div
      inert={hidden}
      className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${
        hidden ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100"
      }`}
    >
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}
