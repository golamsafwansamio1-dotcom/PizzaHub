"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

import RoleGuard from "@/components/RoleGuard";
import { StatusTracker } from "@/components/dashboards/CustomerOrders";
import { apiFetch } from "@/lib/api";
import { ROLE_CUSTOMER } from "@/lib/roles";

function OrderDetailsContent({ orderId }) {
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [cancelling, setCancelling] = useState(false);

  const loadOrder = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const result = await apiFetch(`/api/orders/${orderId}`);
      setOrder(result.data);
    } catch (err) {
      setError(err.message || "Unable to load order details.");
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    queueMicrotask(() => loadOrder());
  }, [loadOrder]);

  const handleCancel = async () => {
    if (!window.confirm("Cancel this pending order?")) {
      return;
    }

    try {
      setCancelling(true);
      setError("");
      setMessage("");

      const result = await apiFetch(`/api/orders/${orderId}/cancel`, {
        method: "PATCH",
      });

      setMessage(result.message || "Order cancelled successfully.");
      await loadOrder();
    } catch (err) {
      setError(err.message || "Unable to cancel order.");
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <p className="text-lg font-semibold text-gray-600">
          Loading order details...
        </p>
      </div>
    );
  }

  if (error || !order) {
    return (
      <section className="rounded-2xl bg-white p-6 shadow">
        <p className="rounded-lg bg-red-100 p-3 text-red-700">
          {error || "Order not found."}
        </p>
        <Link
          href="/dashboard/customer"
          className="mt-5 inline-block rounded-full bg-orange-600 px-6 py-3 font-semibold text-white"
        >
          Back to Dashboard
        </Link>
      </section>
    );
  }

  return (
    <section className="space-y-6 rounded-2xl bg-white p-6 shadow">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-5">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">
            Order #{String(order._id).slice(-8)}
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            {order.createdAt
              ? new Date(order.createdAt).toLocaleString()
              : "Date unavailable"}
          </p>
        </div>

        <Link
          href="/dashboard/customer"
          className="rounded-full border border-orange-500 px-5 py-2 font-semibold text-orange-600 hover:bg-orange-50"
        >
          Back to Dashboard
        </Link>
      </div>

      {message && (
        <p className="rounded-lg bg-green-100 p-3 text-green-700">{message}</p>
      )}

      <div className="flex flex-wrap gap-2">
        <span className="rounded-full bg-orange-100 px-3 py-1 text-sm font-semibold text-orange-700">
          Order: {order.status || "pending"}
        </span>
        <span className="rounded-full bg-blue-100 px-3 py-1 text-sm font-semibold text-blue-700">
          Payment: {order.paymentStatus || "unpaid"}
        </span>
      </div>

      <div>
        <h3 className="mb-3 text-lg font-bold text-gray-900">Items</h3>
        <div className="space-y-3">
          {order.items?.map((item, index) => (
            <div
              key={item.menuItemId || index}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-100 p-4"
            >
              <div>
                <h4 className="font-semibold text-gray-800">{item.itemName}</h4>
                <p className="text-sm text-gray-500">
                  ৳{item.price} × {item.quantity}
                </p>
              </div>

              <div className="text-right">
                <p className="font-semibold text-gray-800">
                  ৳{item.subtotal ?? Number(item.price) * Number(item.quantity)}
                </p>
                <span className="mt-1 inline-block rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-700">
                  Pizza Status: {item.status || "pending"}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h3 className="mb-2 text-lg font-bold text-gray-900">
          Order Status Tracking
        </h3>
        <StatusTracker status={order.status} />
      </div>

      <div className="grid gap-4 border-t pt-5 sm:grid-cols-2">
        <div>
          <p className="text-sm text-gray-500">Delivery Address</p>
          <p className="mt-1 font-medium text-gray-800">
            {order.deliveryAddress || "Not available"}
          </p>
        </div>

        <div className="sm:text-right">
          <p className="text-sm text-gray-500">Total Amount</p>
          <p className="mt-1 text-2xl font-extrabold text-orange-600">
            ৳{order.totalAmount ?? order.totalPrice ?? 0}
          </p>
        </div>
      </div>

      {order.status === "pending" && (
        <button
          type="button"
          onClick={handleCancel}
          disabled={cancelling}
          className="rounded-full border border-red-500 px-6 py-3 font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
        >
          {cancelling ? "Cancelling..." : "Cancel Pending Order"}
        </button>
      )}
    </section>
  );
}

export default function CustomerOrderDetails({ orderId }) {
  return (
    <RoleGuard allowedRole={ROLE_CUSTOMER}>
      <main className="min-h-screen bg-orange-50 px-4 py-10">
        <div className="mx-auto max-w-4xl">
          <OrderDetailsContent orderId={orderId} />
        </div>
      </main>
    </RoleGuard>
  );
}
