"use client";

import { useMemo, useState } from "react";
import { ClipboardList, Search, Trash2, X } from "lucide-react";
import { AdminOrderList } from "@/components/admin/AdminOrderList";
import { PillTabs } from "@/components/partner/ui";
import { Card, Empty, PageHead } from "@/components/partner/workspace";
import { DashLoading } from "@/components/ui/motion";
import type { Order } from "@/types/store";

interface AdminOrdersPanelProps {
  title: string;
  subtitle: string;
  orders: Order[];
  /** False until the first orders arrive, so a loading list is not shown as empty. */
  loaded: boolean;
  onDeleteOrder: (orderId: string) => Promise<void>;
  /** Omit on filtered views so "Clear all" cannot delete orders outside the view. */
  onClearAllOrders?: () => Promise<number>;
}

/** Local calendar day of an ISO timestamp, as YYYY-MM-DD (for the date filters). */
function localDayKey(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

type OrderFilter = "all" | "awaiting_transfer" | "paid" | "in_transit" | "pickup";

function matchesFilter(order: Order, filter: OrderFilter): boolean {
  if (filter === "awaiting_transfer" || filter === "paid") return order.paymentStatus === filter;
  if (filter === "pickup") return order.fulfillmentType === "pickup";
  if (filter === "in_transit") {
    return order.trackingStatus === "in_transit" || order.trackingStatus === "out_for_delivery" || order.trackingStatus === "dispatched";
  }
  return true;
}

const FILTER_TABS: { id: OrderFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "awaiting_transfer", label: "Awaiting transfer" },
  { id: "paid", label: "Paid" },
  { id: "in_transit", label: "In transit" },
  { id: "pickup", label: "Store pickup" },
];

const FIELD =
  "h-11 rounded-xl border border-[#DED9D0] bg-white text-base font-normal text-[#111111] focus:border-brand focus:ring-2 focus:ring-brand/15 focus:outline-none sm:text-sm";

export function AdminOrdersPanel({
  title,
  subtitle,
  orders,
  loaded,
  onDeleteOrder,
  onClearAllOrders,
}: AdminOrdersPanelProps) {
  const [filter, setFilter] = useState<OrderFilter>("all");
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const [pendingDelete, setPendingDelete] = useState<Order | null>(null);
  const [showClearAll, setShowClearAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (!matchesFilter(order, filter)) return false;

      if (dateFrom || dateTo) {
        const day = localDayKey(order.createdAt);
        if (dateFrom && day < dateFrom) return false;
        if (dateTo && day > dateTo) return false;
      }

      if (q) {
        return (
          order.orderCode.toLowerCase().includes(q) ||
          order.customer.fullName.toLowerCase().includes(q) ||
          order.customer.phone.includes(q)
        );
      }
      return true;
    });
  }, [orders, filter, search, dateFrom, dateTo]);

  const countOf = (target: OrderFilter) => orders.filter((o) => matchesFilter(o, target)).length;

  function closeDialog() {
    if (busy) return;
    setPendingDelete(null);
    setShowClearAll(false);
    setDialogError(null);
  }

  async function confirmDeleteOne() {
    if (!pendingDelete) return;
    setBusy(true);
    setDialogError(null);
    try {
      await onDeleteOrder(pendingDelete.id);
      setPendingDelete(null);
    } catch (error) {
      setDialogError(error instanceof Error ? error.message : "Could not delete the order.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmClearAll() {
    setBusy(true);
    setDialogError(null);
    try {
      await onClearAllOrders?.();
      setShowClearAll(false);
    } catch (error) {
      setDialogError(error instanceof Error ? error.message : "Could not clear the orders.");
    } finally {
      setBusy(false);
    }
  }

  const dialogOpen = pendingDelete !== null || showClearAll;

  return (
    <div className="space-y-6">
      {/* Confirmation pop-up */}
      {dialogOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E9E5DC] bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <h3 id="confirm-title" className="font-sans text-base font-bold text-[#111111]">
                {showClearAll ? "Delete all orders?" : "Delete this order?"}
              </h3>
              <button
                type="button"
                onClick={closeDialog}
                disabled={busy}
                aria-label="Close"
                className="rounded-full p-1 text-[#6E6A63] hover:bg-[#F6FAF8] disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-sm text-[#5D5952]">
              {showClearAll
                ? `This permanently deletes all ${orders.length} order(s). Items that have not been sent out go back on sale. This cannot be undone.`
                : `Order ${pendingDelete?.orderCode} for ${pendingDelete?.customer.fullName} will be permanently deleted. Items that have not been sent out go back on sale. This cannot be undone.`}
            </p>

            {dialogError && (
              <p role="alert" className="mt-4 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                {dialogError}
              </p>
            )}

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeDialog}
                disabled={busy}
                className="inline-flex items-center justify-center rounded-full border border-[#DED9D0] px-4 h-10 text-sm font-semibold text-[#111111] hover:border-brand disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={showClearAll ? confirmClearAll : confirmDeleteOne}
                disabled={busy}
                className="inline-flex items-center justify-center rounded-full bg-red-700 px-4 h-10 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60"
              >
                {busy ? "Deleting…" : showClearAll ? "Delete all" : "Delete order"}
              </button>
            </div>
          </div>
        </div>
      )}

      <PageHead
        title={title}
        subtitle={subtitle}
        action={
          onClearAllOrders && (
            <button
              type="button"
              onClick={() => {
                setDialogError(null);
                setShowClearAll(true);
              }}
              disabled={orders.length === 0}
              className="inline-flex h-10 items-center gap-2 rounded-full px-3 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-40"
            >
              <Trash2 className="h-4 w-4" aria-hidden />
              Clear all orders
            </button>
          )
        }
      />

      <div className="space-y-4">
        <PillTabs label="Filter orders" tabs={FILTER_TABS.map((tab) => ({ ...tab, count: countOf(tab.id) }))} value={filter} onChange={setFilter} />

        <div className="grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap">
          <div className="relative col-span-2 min-w-0 sm:min-w-64 sm:flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6E6A63]" aria-hidden />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Order code, name or phone"
              aria-label="Search orders"
              className={`${FIELD} w-full pr-3 pl-10`}
            />
          </div>
          <label className="min-w-0 text-xs font-semibold text-[#5D5952]">
            From
            <input type="date" value={dateFrom} max={dateTo || undefined} onChange={(e) => setDateFrom(e.target.value)} className={`${FIELD} mt-1 block w-full px-3 sm:w-40`} />
          </label>
          <label className="min-w-0 text-xs font-semibold text-[#5D5952]">
            To
            <input type="date" value={dateTo} min={dateFrom || undefined} onChange={(e) => setDateTo(e.target.value)} className={`${FIELD} mt-1 block w-full px-3 sm:w-40`} />
          </label>
          {(dateFrom || dateTo) && (
            <button
              type="button"
              onClick={() => {
                setDateFrom("");
                setDateTo("");
              }}
              className="col-span-2 h-11 rounded-full px-3 text-sm font-semibold text-[#0F6A4B] hover:text-brand"
            >
              Clear dates
            </button>
          )}
        </div>
      </div>

      {!loaded ? (
        <DashLoading label="Loading orders" rows={5} />
      ) : (
        <Card>
          {filteredOrders.length === 0 ? (
            orders.length === 0 ? (
              <Empty icon={ClipboardList} title="No orders yet" text="New orders appear here as soon as they are placed." />
            ) : (
              <Empty icon={Search} title="No matching orders" text="Try another filter, name or date." />
            )
          ) : (
            <>
              {filteredOrders.length < orders.length && (
                <p className="mb-1 text-sm text-[#6E6A63]">
                  Showing {filteredOrders.length} of {orders.length}
                </p>
              )}
              <AdminOrderList
                orders={filteredOrders}
                onDelete={(order) => {
                  setDialogError(null);
                  setPendingDelete(order);
                }}
              />
            </>
          )}
        </Card>
      )}
    </div>
  );
}
