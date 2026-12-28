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
        <div className="bg-brand px-4 py-2 text-white">
          <p className="mx-auto flex max-w-7xl items-start justify-center gap-2 text-sm font-medium sm:items-center">
            <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-lime sm:mt-0" aria-hidden />
            <span className="min-w-0 break-words">{notice}</span>
          </p>
        </div>
      )}
    </div>
  );
}
