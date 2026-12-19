"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

import Icon from "@/components/Icons";
import {
  Alert,
  buttonClasses,
  Card,
  EmptyState,
  ErrorState,
  formatCurrency,
  formatDateTime,
  SectionHeading,
  shortId,
  Skeleton,
  StatusBadge,
} from "@/components/ui/DashboardUI";
import { apiFetch } from "@/lib/api";
import { useSession } from "@/lib/auth-client";
import { useCustomerOrders } from "@/hooks/useDashboardData";

const TRACKING_STEPS = ["pending", "preparing", "ready", "delivered"];

export function StatusTracker({ status }) {
  if (status === "cancelled") {
    return (
      <p className="mt-4 inline-flex items-center gap-2 rounded-xl bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 ring-1 ring-red-200">
        <Icon name="xCircle" size={16} />
        This order was cancelled.
      </p>
    );
  }

  const currentIndex = TRACKING_STEPS.indexOf(String(status || "pending"));

  return (
    <div className="mt-5 flex flex-wrap items-center gap-2">
      {TRACKING_STEPS.map((step, index) => {
        const reached = index <= currentIndex;

        return (
          <span
            key={step}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold capitalize ring-1 ring-inset ${
              reached
                ? "bg-orange-50 text-orange-700 ring-orange-200"
                : "bg-slate-50 text-slate-400 ring-slate-200"
            }`}
          >
            {reached ? <Icon name="check" size={12} /> : <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />}
            {index + 1}. {step}
          </span>
        );
      })}
    </div>
  );
}

function OrderCard({ order, onCancel, cancellingId }) {
  const canCancel = String(order.status || "pending") === "pending";

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03),0_8px_24px_rgba(15,23,42,0.04)]">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 bg-slate-50/70 px-5 py-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-500 text-white">
              <Icon name="bag" size={17} />
            </span>
            <h3 className="text-base font-bold text-slate-800">
              Order #{shortId(order._id)}
            </h3>
          </div>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
            <Icon name="calendar" size={13} />
            {formatDateTime(order.createdAt)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={order.status} label={`Order: ${order.status || "pending"}`} />
          <StatusBadge status={order.paymentStatus} label={`Payment: ${order.paymentStatus || "unpaid"}`} />
        </div>
      </div>

      <div className="space-y-3 px-5 py-5">
        {(order.items || []).map((item, index) => (
          <div
            key={item.menuItemId || index}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-white px-4 py-3"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-800">
                {item.itemName || "Menu item"}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {formatCurrency(item.price)} × {item.quantity}
              </p>
            </div>

            <div className="text-right">
              <p className="text-sm font-bold text-slate-800">
                {formatCurrency(
                  item.subtotal ?? Number(item.price || 0) * Number(item.quantity || 0)
                )}
              </p>
              <StatusBadge
                status={item.status}
                label={`Pizza: ${item.status || "pending"}`}
                className="mt-1.5"
              />
            </div>
          </div>
        ))}

        <StatusTracker status={order.status} />
      </div>

      <div className="flex flex-wrap items-end justify-between gap-5 border-t border-slate-100 bg-slate-50/60 px-5 py-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Delivery address
          </p>
          <p className="mt-1 flex items-start gap-1.5 break-words text-sm font-medium text-slate-700">
            <Icon name="location" size={15} className="mt-0.5 shrink-0 text-orange-500" />
            {order.deliveryAddress || "Not available"}
          </p>
        </div>

        <div className="text-right">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Total
          </p>
          <p className="mt-1 text-2xl font-extrabold text-orange-500">
            {formatCurrency(order.totalAmount ?? order.totalPrice ?? 0)}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-4">
        <Link
          href={`/dashboard/customer/orders/${order._id}`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-orange-600 hover:text-orange-700"
        >
          View full details
          <Icon name="arrowRight" size={15} />
        </Link>

        {canCancel && (
          <button
            type="button"
            onClick={() => onCancel(order._id)}
            disabled={cancellingId === order._id}
            className={buttonClasses("danger", "sm")}
          >
            <Icon name="xCircle" size={14} />
            {cancellingId === order._id ? "Cancelling..." : "Cancel order"}
          </button>
        )}
      </div>
    </article>
  );
}

export default function CustomerOrders({
  title = "My Orders",
  description = "Every order placed with your account, with live status and details.",
  icon = "bag",
  emptyTitle = "No orders here yet",
  emptyDescription = "When you place an order, its details and tracking status will appear here.",
  orders: providedOrders,
  loading: providedLoading,
  error: providedError,
  refresh: providedRefresh,
  onOrdersLoaded,
}) {
  const { data: session, isPending } = useSession();
  const useFallback =
    providedOrders === undefined &&
    providedLoading === undefined &&
    providedError === undefined &&
    providedRefresh === undefined;
  const fallback = useCustomerOrders(useFallback);
  const orders = providedOrders ?? fallback.orders;
  const loading = providedLoading ?? fallback.loading;
  const error = providedError ?? fallback.error;
  const refresh = providedRefresh ?? fallback.refresh;

  const [message, setMessage] = useState("");
  const [cancelError, setCancelError] = useState("");
  const [cancellingId, setCancellingId] = useState("");

  useEffect(() => {
    if (onOrdersLoaded && !loading && orders.length) {
      queueMicrotask(() => onOrdersLoaded(orders));
    }
  }, [onOrdersLoaded, loading, orders]);

  const handleCancel = useCallback(
    async (orderId) => {
      if (!window.confirm("Cancel this pending order? This cannot be undone.")) {
        return;
      }

      try {
        setCancellingId(orderId);
        setCancelError("");
        setMessage("");

        const result = await apiFetch(`/api/orders/${orderId}/cancel`, {
          method: "PATCH",
        });

        setMessage(result.message || "Order cancelled successfully.");
        await refresh();
      } catch (err) {
        setCancelError(err.message || "Unable to cancel order.");
      } finally {
        setCancellingId("");
      }
    },
    [refresh]
  );

  if (!session?.user && !isPending) {
    return (
      <EmptyState
        icon="lock"
        title="Please log in"
        description="Sign in to view the orders attached to your account."
        action={
          <Link href="/login" className={buttonClasses("primary", "md")}>
            Login
          </Link>
        }
      />
    );
  }

  return (
    <Card className="p-5 sm:p-7">
      <SectionHeading
        eyebrow="Order center"
        title={title}
        description={description}
        icon={icon}
        action={
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className={buttonClasses("secondary", "sm")}
          >
            <Icon name="refresh" size={14} />
            Refresh
          </button>
        }
      />

      {message && (
        <Alert tone="success" title="Order updated" className="mb-5">
          {message}
        </Alert>
      )}

      {cancelError && (
        <Alert tone="error" className="mb-5">
          {cancelError}
        </Alert>
      )}

      {error && !loading ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : loading ? (
        <div className="space-y-4">
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-24 w-full rounded-2xl" />
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          icon={icon}
          title={emptyTitle}
          description={emptyDescription}
          action={
            <Link href="/" className={buttonClasses("primary", "md")}>
              Browse menu
            </Link>
          }
        />
      ) : (
        <div className="space-y-5">
          {orders.map((order) => (
            <OrderCard
              key={order._id}
              order={order}
              onCancel={handleCancel}
              cancellingId={cancellingId}
            />
          ))}
        </div>
      )}
    </Card>
  );
}
