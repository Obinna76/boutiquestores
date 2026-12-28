"use client";

import { useEffect } from "react";
import { Clock, Megaphone } from "lucide-react";
import { STORE_CLOSED_TITLE } from "@/lib/constants/store-status";
import { useStoreStatus, watchStoreStatus } from "@/lib/store/store-status";

/** Bar at the top of every storefront page: the admin's notice, and a message while online orders are closed. */
export function StoreNotice() {
  const isOpen = useStoreStatus((s) => s.isOpen);
  const notice = useStoreStatus((s) => s.notice);

  useEffect(() => watchStoreStatus(), []);

  return (
    <div role="status">
      {!isOpen && (
        <div className="border-b border-[#F2D58A] bg-[#FFF9EA] px-4 py-2.5 text-[#6B4300]">
          <p className="mx-auto flex max-w-7xl items-start justify-center gap-2 text-sm sm:items-center">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 sm:mt-0" aria-hidden />
            <span>
              <strong className="font-semibold">{STORE_CLOSED_TITLE}.</strong> You can still look around.
            </span>
          </p>
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-3 overflow-hidden bg-brand py-2 text-sm font-medium whitespace-nowrap text-white">
          <Megaphone className="ml-4 h-4 w-4 shrink-0 text-lime" aria-hidden />
          <div className="flex min-w-0 flex-1 overflow-hidden">
            <div className="flex shrink-0 animate-marquee hover:[animation-play-state:paused] motion-reduce:animate-none">
              {[0, 1].map((group) => (
                <div key={group} className="flex shrink-0" aria-hidden={group === 1}>
                  {Array.from({ length: 8 }, (_, i) => (
                    <span key={i} className="pr-16">
                      {notice}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
