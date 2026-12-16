
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "@/lib/auth-client";

const SERVER_URL = process.env.NEXT_PUBLIC_SERVER_URL;

export default function AdminOrdersPage() {
  const { data: session, isPending } = useSession();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const fetchOrders = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `${SERVER_URL}/api/admin/all-orders`,
        {
          credentials: "include",
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Failed to fetch orders.");
      }

      setOrders(result.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (session?.user) {
      fetchOrders();
    } else if (!isPending) {
      setLoading(false);
    }
  }, [session, isPending]);

  const updateStatus = async (orderId, status) => {
    try {
      setMessage("");
      setError("");

      const response = await fetch(
        `${SERVER_URL}/api/admin/update-order-status/${orderId}`,
        {
          method: "PATCH",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Status update failed.");
      }

      setMessage("Order status updated successfully!");

      await fetchOrders();
    } catch (err) {
      setError(err.message);
    }
  };

  if (isPending || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        Loading orders...
      </div>
    );
  }

  if (!session?.user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <h1 className="text-2xl font-bold">
          Please Login First
        </h1>

        <Link
          href="/login"
          className="rounded-lg bg-orange-600 px-6 py-3 text-white"
        >
          Login
        </Link>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-orange-50 px-4 py-10">
      <div className="mx-auto max-w-7xl">

        {/* Header */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-gray-900">
              Admin Orders Dashboard
            </h1>

            <p className="mt-2 text-gray-600">
              Manage all customer orders.
            </p>
          </div>

          <Link
            href="/admin/dashboard"
            className="rounded-full bg-gray-800 px-6 py-3 font-semibold text-white hover:bg-gray-700"
          >
            Back to Dashboard
          </Link>
        </div>

        {/* Messages */}
        {message && (
          <div className="mb-5 rounded-xl bg-green-100 p-4 text-green-700">
            {message}
          </div>
        )}

        {error && (
          <div className="mb-5 rounded-xl bg-red-100 p-4 text-red-700">
            {error}
          </div>
        )}

        {/* Statistics */}
        <div className="mb-8 grid gap-5 sm:grid-cols-3">
          <div className="rounded-2xl bg-white p-6 shadow">
            <p className="text-gray-500">Total Orders</p>
            <h2 className="mt-2 text-3xl font-bold text-gray-900">
              {orders.length}
            </h2>
          </div>

          <div className="rounded-2xl bg-white p-6 shadow">
            <p className="text-gray-500">Pending Orders</p>
            <h2 className="mt-2 text-3xl font-bold text-yellow-600">
              {orders.filter((order) => order.status === "pending").length}
            </h2>
          </div>

          <div className="rounded-2xl bg-white p-6 shadow">
            <p className="text-gray-500">Delivered Orders</p>
            <h2 className="mt-2 text-3xl font-bold text-green-600">
              {orders.filter((order) => order.status === "delivered").length}
            </h2>
          </div>
        </div>

        {/* Orders */}
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-gray-900">
            All Customer Orders
          </h2>

          <button
            onClick={fetchOrders}
            className="rounded-lg bg-orange-600 px-5 py-2 font-semibold text-white hover:bg-orange-700"
          >
            Refresh
          </button>
        </div>

        {orders.length === 0 ? (
          <div className="rounded-2xl bg-white p-10 text-center shadow">
            <h2 className="text-xl font-bold text-gray-700">
              No Orders Found
            </h2>

            <p className="mt-2 text-gray-500">
              Customer orders will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {orders.map((order) => (
              <div
                key={order._id}
                className="rounded-2xl bg-white p-6 shadow"
              >
                <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
                  <div>
                    <h3 className="text-xl font-bold text-gray-900">
                      Order #{order._id.slice(-6)}
                    </h3>

                    <p className="mt-1 text-sm text-gray-500">
                      {new Date(order.createdAt).toLocaleString()}
                    </p>
                  </div>

                  <span className="rounded-full bg-orange-100 px-4 py-2 text-sm font-bold capitalize text-orange-700">
                    {order.status}
                  </span>
                </div>

                {/* Customer Information */}
                <div className="my-5 space-y-2">
                  <p className="text-gray-700 break-all">
                    <strong>Customer ID:</strong> {order.customerId}
                  </p>

                  <p className="text-gray-700">
                    <strong>Delivery Address:</strong>{" "}
                    {order.deliveryAddress}
                  </p>

                  <p className="text-gray-700">
                    <strong>Payment Status:</strong>{" "}
                    {order.paymentStatus}
                  </p>
                </div>

                {/* Order Items */}
                <h4 className="mb-3 font-bold text-gray-800">
                  Ordered Items
                </h4>

                <div className="space-y-4">
                  {order.items?.map((item, index) => (
                    <div
                      key={`${item.menuItemId}-${index}`}
                      className="flex flex-wrap items-center gap-4 rounded-xl bg-orange-50 p-4"
                    >
                      {item.image && (
                        <img
                          src={item.image}
                          alt={item.itemName}
                          className="h-20 w-20 rounded-lg object-cover"
                        />
                      )}

                      <div className="flex-1">
                        <h5 className="font-bold text-gray-900">
                          {item.itemName}
                        </h5>

                        <p className="text-sm text-gray-600">
                          Price: ৳{item.price}
                        </p>

                        <p className="text-sm text-gray-600">
                          Quantity: {item.quantity}
                        </p>

                        <p className="font-semibold text-orange-600">
                          Subtotal: ৳{item.subtotal}
                        </p>

                        <p className="text-sm text-gray-600">
                          Vendor Item Status: {item.status || "pending"}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Total and Status */}
                <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t pt-5">
                  <div>
                    <p className="text-gray-500">
                      Total Amount
                    </p>

                    <p className="text-2xl font-extrabold text-orange-600">
                      ৳{order.totalPrice}
                    </p>
                  </div>

                  <div className="w-full sm:w-64">
                    <label className="mb-2 block font-semibold text-gray-700">
                      Update Order Status
                    </label>

                    <select
                      value={order.status}
                      onChange={(e) =>
                        updateStatus(order._id, e.target.value)
                      }
                      className="w-full rounded-lg border border-gray-300 p-3 outline-none focus:border-orange-500"
                    >
                      <option value="pending">Pending</option>
                      <option value="preparing">Preparing</option>
                      <option value="ready">Ready</option>
                      <option value="delivered">Delivered</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
