"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * A horizontal list that follows the mouse wheel: scrolling down over it moves the list sideways.
 * Once the list reaches either end, the wheel scrolls the page again.
 */
export function SellerRail({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    function onWheel(event: WheelEvent) {
      const maxLeft = el!.scrollWidth - el!.clientWidth;
      if (maxLeft <= 0) return;
      // Leave sideways trackpad gestures to the browser.
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;

      const atStart = el!.scrollLeft <= 0;
      const atEnd = el!.scrollLeft >= maxLeft;
      if ((event.deltaY < 0 && atStart) || (event.deltaY > 0 && atEnd)) return;

      event.preventDefault();
      el!.scrollLeft = Math.min(maxLeft, Math.max(0, el!.scrollLeft + event.deltaY));
    }

    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  return (
    <ul
      ref={ref}
      className="flex min-w-0 flex-1 gap-3 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {children}
    </ul>
  );
}
