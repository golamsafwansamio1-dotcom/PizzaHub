"use client";

import { useCallback, useState } from "react";
import Link from "next/link";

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
import { useSession } from "@/lib/auth-client";
import { useVendorWorkspace } from "@/hooks/useDashboardData";

const STATUS_OPTIONS = ["pending", "preparing", "ready", "delivered", "cancelled"];

export default function VendorOrders({
  orders: providedOrders,
  loading: providedLoading,
  error: providedError,
  refresh: providedRefresh,
}) {
  const { data: session, isPending } = useSession();
  const useFallback =
    providedOrders === undefined &&
    providedLoading === undefined &&
    providedError === undefined &&
    providedRefresh === undefined;
  const fallback = useVendorWorkspace(useFallback);

  const orders = providedOrders ?? fallback.orders;
  const loading = providedLoading ?? fallback.loading;
  const error = providedError ?? fallback.errors?.orders ?? "";
  const refresh = providedRefresh ?? fallback.refresh;

  const [message, setMessage] = useState("");
  const [messageTone, setMessageTone] = useState("success");
  const [actionError, setActionError] = useState("");
  const [updating, setUpdating] = useState("");
  const [pendingAction, setPendingAction] = useState(null);

  const requestStatusChange = (orderId, menuItemId, status) => {
    const labels = {
      preparing: "start preparing",
      ready: "mark this item ready",
      delivered: "mark this item delivered",
      cancelled: "reject this item",
      pending: "reset this item to pending",
    };

    setPendingAction({
      orderId,
      menuItemId,
      status,
      label: labels[status] || "update this item",
    });
  };

  const confirmStatusChange = useCallback(async () => {
    if (!pendingAction) {
      return;
    }

    try {
      setUpdating(`${pendingAction.orderId}:${pendingAction.menuItemId}`);
      setActionError("");
      setMessage("");

      await apiFetch(
        `/api/orders/vendor-orders/${pendingAction.orderId}/items/${pendingAction.menuItemId}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: pendingAction.status }),
        }
      );

      setMessage(
        pendingAction.status === "cancelled"
          ? "Order item rejected."
          : "Order status updated successfully."
      );
      setMessageTone("success");
      setPendingAction(null);
      await refresh();
    } catch (err) {
      setActionError(err.message || "Unable to update order status.");
      setMessageTone("error");
      setPendingAction(null);
    } finally {
      setUpdating("");
    }
  }, [pendingAction, refresh]);

  if (!session?.user && !isPending) {
    return (
      <EmptyState
        icon="lock"
        title="Please log in"
        description="Only the vendor account that owns these orders can view them."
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
        eyebrow="Fulfillment"
        title="Manage orders"
        description="Only items belonging to your kitchen are shown here. Update their status as you prepare and deliver them."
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
            <Skeleton key={index} className="h-40 w-full rounded-2xl" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          icon="bag"
          title="No orders yet"
          description="Customer orders for your menu items will appear here as soon as they are placed."
        />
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

                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={order.status} label={`Order: ${order.status || "pending"}`} />
                  <StatusBadge
                    status={order.paymentStatus}
                    label={`Payment: ${order.paymentStatus || "unpaid"}`}
                  />
                </div>
              </div>

              <div className="space-y-3 px-5 py-5">
                {(order.items || []).map((item, index) => {
                  const itemKey = `${order._id}:${item.menuItemId}`;
                  const itemStatus = item.status || "pending";

                  return (
                    <div
                      key={`${item.menuItemId || "item"}-${index}`}
                      className="grid gap-4 rounded-xl border border-slate-100 bg-white p-4 md:grid-cols-[auto_1fr_auto]"
                    >
                      {item.image && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.image}
                          alt=""
                          className="h-20 w-20 rounded-xl object-cover ring-1 ring-slate-200"
                        />
                      )}

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-sm font-bold text-slate-800">
                            {item.itemName}
                          </h4>
                          <StatusBadge status={itemStatus} label={`Pizza: ${itemStatus}`} />
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {formatCurrency(item.price)} × {item.quantity}
                        </p>
                        <p className="mt-1 text-sm font-bold text-orange-600">
                          {formatCurrency(
                            item.subtotal ?? Number(item.price || 0) * Number(item.quantity || 0)
                          )}
                        </p>
                      </div>

                      <div className="flex flex-col gap-2 sm:min-w-[190px]">
                        <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Update item status
                        </label>
                        <select
                          value={itemStatus}
                          onChange={(event) =>
                            requestStatusChange(order._id, item.menuItemId, event.target.value)
                          }
                          disabled={updating === itemKey}
                          className="field"
                        >
                          {STATUS_OPTIONS.map((status) => (
                            <option key={status} value={status}>
                              {status.charAt(0).toUpperCase() + status.slice(1)}
                            </option>
                          ))}
                        </select>

                        {itemStatus === "pending" && (
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                requestStatusChange(order._id, item.menuItemId, "preparing")
                              }
                              disabled={updating === itemKey}
                              className={buttonClasses("success", "sm")}
                            >
                              <Icon name="check" size={13} />
                              Accept
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                requestStatusChange(order._id, item.menuItemId, "cancelled")
                              }
                              disabled={updating === itemKey}
                              className={buttonClasses("danger", "sm")}
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-end justify-between gap-4 border-t border-slate-100 bg-slate-50/60 px-5 py-4">
                <div className="min-w-0 space-y-1 text-sm">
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
                </div>

                <div className="text-right">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Your revenue
                  </p>
                  <p className="mt-1 text-xl font-extrabold text-orange-500">
                    {formatCurrency(order.vendorTotal ?? 0)}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingAction)}
        title="Confirm order update"
        description={`Are you sure you want to ${pendingAction?.label || "update this item"}? The customer will see the new status.`}
        confirmLabel="Confirm update"
        tone={pendingAction?.status === "cancelled" ? "danger" : "primary"}
        loading={Boolean(updating)}
        onCancel={() => setPendingAction(null)}
        onConfirm={confirmStatusChange}
      />
    </Card>
  );
}
