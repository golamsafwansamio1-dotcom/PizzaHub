
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "@/lib/auth-client";

const SERVER_URL = process.env.NEXT_PUBLIC_SERVER_URL;

export default function VendorOrdersPage() {
  const { data: session, isPending } = useSession();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const fetchOrders = async () => {
    try {
      setLoading(true);

      const response = await fetch(
        `${SERVER_URL}/api/orders/vendor-orders`,
        {
          credentials: "include",
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Failed to fetch orders.");
      }

      setOrders(result.data || []);
    } catch (error) {
      setMessage(error.message);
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

  const updateStatus = async (orderId, menuItemId, status) => {
    try {
      setMessage("");

      const response = await fetch(
        `${SERVER_URL}/api/orders/vendor-orders/${orderId}/items/${menuItemId}/status`,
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
    } catch (error) {
      setMessage(error.message);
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
        <h1 className="text-2xl font-bold">Please Login First</h1>
        <Link
          href="/login"
          className="bg-orange-500 text-white px-6 py-3 rounded-lg"
        >
          Login
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-orange-50 p-5 md:p-10">
      <div className="max-w-6xl mx-auto">

        <div className="flex flex-wrap justify-between items-center gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-800">
              Vendor Orders
            </h1>
            <p className="text-gray-600 mt-2">
              Manage your customer orders here.
            </p>
          </div>

          <Link
            href="/vendor/dashboard"
            className="bg-gray-800 text-white px-5 py-3 rounded-lg"
          >
            Back to Dashboard
          </Link>
        </div>

        {message && (
          <div className="bg-white border border-orange-200 text-gray-700 p-4 rounded-lg mb-6">
            {message}
          </div>
        )}

        <div className="bg-white rounded-xl shadow p-5 mb-6">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold text-gray-800">
              Total Orders: {orders.length}
            </h2>

            <button
              onClick={fetchOrders}
              className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-lg"
            >
              Refresh
            </button>
          </div>
        </div>

        {orders.length === 0 ? (
          <div className="bg-white rounded-xl p-10 text-center shadow">
            <h2 className="text-xl font-bold text-gray-700">
              No Orders Yet
            </h2>
            <p className="text-gray-500 mt-2">
              Customer orders will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {orders.map((order) => (
              <div
                key={order._id}
                className="bg-white rounded-xl shadow p-6"
              >
                <div className="flex flex-wrap justify-between gap-3 border-b pb-4 mb-4">
                  <div>
                    <h2 className="font-bold text-lg text-gray-800">
                      Order #{order._id.slice(-6)}
                    </h2>

                    <p className="text-sm text-gray-500 mt-1">
                      {new Date(order.createdAt).toLocaleString()}
                    </p>
                  </div>

                  <span className="bg-orange-100 text-orange-700 px-4 py-2 rounded-full text-sm font-semibold">
                    {order.status}
                  </span>
                </div>

                <div className="space-y-4">
                  {order.items.map((item, index) => (
                    <div
                      key={`${item.menuItemId}-${index}`}
                      className="flex flex-col md:flex-row gap-4 border-b pb-4"
                    >
                      {item.image && (
                        <img
                          src={item.image}
                          alt={item.itemName}
                          className="w-24 h-24 object-cover rounded-lg"
                        />
                      )}

                      <div className="flex-1">
                        <h3 className="font-bold text-gray-800">
                          {item.itemName}
                        </h3>

                        <p className="text-gray-600">
                          Price: ৳{item.price}
                        </p>

                        <p className="text-gray-600">
                          Quantity: {item.quantity}
                        </p>

                        <p className="font-semibold text-orange-600">
                          Subtotal: ৳{item.subtotal}
                        </p>

                        <p className="text-sm mt-2">
                          Item Status:{" "}
                          <span className="font-semibold">
                            {item.status || "pending"}
                          </span>
                        </p>

                        <div className="mt-3">
                          <label className="block text-sm font-semibold mb-2">
                            Update Status
                          </label>

                          <select
                            value={item.status || "pending"}
                            onChange={(e) =>
                              updateStatus(
                                order._id,
                                item.menuItemId,
                                e.target.value
                              )
                            }
                            className="border rounded-lg p-2 w-full md:w-64"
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

                <div className="mt-4 space-y-2">
                  <p className="text-gray-700">
                    <strong>Customer ID:</strong> {order.customerId}
                  </p>

                  <p className="text-gray-700">
                    <strong>Delivery Address:</strong>{" "}
                    {order.deliveryAddress}
                  </p>

                  <p className="text-lg font-bold text-orange-600">
                    Vendor Total: ৳{order.vendorTotal}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
