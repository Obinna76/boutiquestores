"use client";

import { adminPath } from "@/lib/utils/admin-path";
import { PageHead, formatWhen } from "@/components/partner/workspace";
import { DashLoading } from "@/components/ui/motion";
import { useParams } from "next/navigation";
import { AdminOrderTracking } from "@/components/admin/AdminOrderTracking";
import { useAdminStore } from "@/lib/store/admin-store";

/** Admin page for one order: live tracking and payment, opened from the orders list. */
export function AdminOrderPage() {
  const params = useParams<{ orderId: string }>();
  const orderId = String(params.orderId ?? "");

  const orders = useAdminStore((state) => state.orders);
  const ordersLoaded = useAdminStore((state) => state.ordersLoaded);
  const updatePaymentStatus = useAdminStore((state) => state.updatePaymentStatus);
  const pushTrackingCheckpoint = useAdminStore((state) => state.pushTrackingCheckpoint);
  const handToTransport = useAdminStore((state) => state.handToTransport);

  const order = orders.find((o) => o.id === orderId || o.id === orderId.toLowerCase());

  return (
    <div className="space-y-6">
      <PageHead
        title={order ? order.orderCode : "Order"}
        subtitle={order && `${order.customer.fullName} · placed ${formatWhen(order.createdAt)}`}
        back={{ href: adminPath("?tab=orders"), label: "Orders" }}
      />

      {!order && !ordersLoaded && (
        <DashLoading label="Loading order" />
      )}

      {!order && ordersLoaded && (
        <p className="rounded-2xl border border-[#E9E5DC] bg-white p-6 text-sm text-[#6E6A63] shadow-[0_1px_2px_rgba(17,17,17,0.04)]">
          This order could not be found. It may have been deleted.
        </p>
      )}

      {order && (
        <AdminOrderTracking
          key={`${order.id}:${order.trackingStatus}:${order.paymentStatus}`}
          order={order}
          onUpdatePaymentStatus={updatePaymentStatus}
          onPushTrackingUpdate={pushTrackingCheckpoint}
          onHandToTransport={handToTransport}
        />
      )}
    </div>
  );
}
