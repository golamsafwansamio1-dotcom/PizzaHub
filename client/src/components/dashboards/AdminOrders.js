"use client";

import { useCallback, useState } from "react";

import Icon from "@/components/Icons";
import {
  Alert,
  buttonClasses,
  Card,
  ConfirmDialog,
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
import { useAdminWorkspace } from "@/hooks/useDashboardData";

const STATUSES = ["pending", "preparing", "ready", "delivered", "cancelled"];

export default function AdminOrders({
  orders: providedOrders,
  loading: providedLoading,
  error: providedError,
  refresh: providedRefresh,
}) {
  const useFallback =
    providedOrders === undefined &&
    providedLoading === undefined &&
    providedError === undefined &&
    providedRefresh === undefined;
  const fallback = useAdminWorkspace(useFallback);

  const orders = providedOrders ?? fallback.orders;
  const loading = providedLoading ?? fallback.loading;
  const error = providedError ?? fallback.errors?.orders ?? "";
  const refresh = providedRefresh ?? fallback.refresh;

  const [message, setMessage] = useState("");
  const [messageTone, setMessageTone] = useState("success");
  const [actionError, setActionError] = useState("");
  const [updatingId, setUpdatingId] = useState("");
  const [pendingChange, setPendingChange] = useState(null);

  const requestChange = (order, status) => {
    if (status === order.status) {
      return;
    }

    setPendingChange({
      order,
      status,
      label: `change order #${shortId(order._id)} to ${status}`,
    });
  };

  const confirmChange = useCallback(async () => {
    if (!pendingChange) {
      return;
    }

    try {
      setUpdatingId(pendingChange.order._id);
      setActionError("");
      setMessage("");

      const result = await apiFetch(
        `/api/admin/update-order-status/${pendingChange.order._id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: pendingChange.status }),
        }
      );

      setMessage(result.message || "Order status updated.");
      setMessageTone("success");
      setPendingChange(null);
      await refresh?.();
    } catch (err) {
      setActionError(err.message || "Unable to update order status.");
      setMessageTone("error");
      setPendingChange(null);
    } finally {
      setUpdatingId("");
    }
  }, [pendingChange, refresh]);

  return (
    <Card className="p-5 sm:p-7">
      <SectionHeading
        eyebrow="Platform operations"
        title="Manage orders"
        description="Monitor every customer order and update its fulfillment status."
        icon="bag"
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
        <Alert tone={messageTone} className="mb-5">
          {message}
        </Alert>
      )}
      {actionError && (
        <Alert tone="error" className="mb-5">
          {actionError}
        </Alert>
      )}

      {error && !loading ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : loading ? (
        <div className="space-y-4">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-40 rounded-2xl" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <EmptyState icon="bag" title="No orders found" description="Customer orders will appear here." />
      ) : (
        <div className="space-y-5">
          {orders.map((order) => (
            <article
              key={order._id}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-500 text-white">
                      <Icon name="bag" size={15} />
                    </span>
                    <h3 className="text-base font-bold text-slate-800">
                      Order #{shortId(order._id)}
                    </h3>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    {formatDateTime(order.createdAt)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <StatusBadge status={order.status} />
                  <StatusBadge
                    status={order.paymentStatus}
                    label={`Payment: ${order.paymentStatus || "unpaid"}`}
                  />
                </div>
              </div>

              <div className="grid gap-4 px-5 py-5 md:grid-cols-[1.3fr_1fr]">
                <div className="space-y-2 text-sm">
                  <p className="flex items-start gap-2 break-all text-slate-600">
                    <Icon name="user" size={14} className="mt-0.5 shrink-0 text-slate-400" />
                    <span>
                      <span className="font-semibold text-slate-500">Customer:</span>{" "}
                      {order.customerId || "—"}
                    </span>
                  </p>
                  <p className="flex items-start gap-2 break-words text-slate-600">
                    <Icon name="location" size={14} className="mt-0.5 shrink-0 text-slate-400" />
                    <span>{order.deliveryAddress || "Address unavailable"}</span>
                  </p>
                  <p className="text-slate-600">
                    <span className="font-semibold text-slate-500">Items:</span>{" "}
                    {order.items?.length || 0}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Update order status
                  </label>
                  <select
                    value={order.status || "pending"}
                    onChange={(event) => requestChange(order, event.target.value)}
                    disabled={updatingId === order._id}
                    className="field mt-2"
                  >
                    {STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status.charAt(0).toUpperCase() + status.slice(1)}
                      </option>
                    ))}
                  </select>
                  <p className="mt-3 text-xs text-slate-500">
                    Total order value:{" "}
                    <span className="font-bold text-slate-700">
                      {formatCurrency(order.totalPrice ?? order.totalAmount ?? 0)}
                    </span>
                  </p>
                </div>
              </div>

              {order.items?.length > 0 && (
                <div className="space-y-2 border-t border-slate-100 px-5 py-4">
                  {order.items.map((item, index) => (
                    <div
                      key={`${item.menuItemId || "item"}-${index}`}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-orange-50/60 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800">
                          {item.itemName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatCurrency(item.price)} × {item.quantity}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={item.status} label={`Item: ${item.status || "pending"}`} />
                        <span className="text-sm font-bold text-slate-700">
                          {formatCurrency(
                            item.subtotal ?? Number(item.price || 0) * Number(item.quantity || 0)
                          )}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingChange)}
        title="Confirm status change"
        description={`Are you sure you want to ${pendingChange?.label || "update this order"}? The customer and vendor will both see the change.`}
        confirmLabel="Confirm change"
        tone={pendingChange?.status === "cancelled" ? "danger" : "primary"}
        loading={Boolean(updatingId)}
        onCancel={() => setPendingChange(null)}
        onConfirm={confirmChange}
      />
    </Card>
  );
}
