
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "@/lib/auth-client";

const API_URL = process.env.NEXT_PUBLIC_SERVER_URL;

export default function MyOrders() {
  const { data: session, isPending } = useSession();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchOrders = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(`${API_URL}/api/orders/my-orders`, {
        method: "GET",
        credentials: "include",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Failed to load orders");
      }

      setOrders(result.data || []);
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isPending && session?.user) {
      fetchOrders();
    } else if (!isPending && !session?.user) {
      setLoading(false);
    }
  }, [isPending, session]);

  if (isPending || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-lg font-semibold text-gray-600">
          Loading orders...
        </p>
      </div>
    );
  }

  if (!session?.user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <h1 className="text-2xl font-bold text-gray-800">
          Please Login First
        </h1>

        <Link
          href="/"
          className="bg-orange-500 text-white px-6 py-3 rounded-lg font-semibold hover:bg-orange-600"
        >
          Go to Home
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-10">
      <div className="max-w-5xl mx-auto">

        {/* Header */}
        <div className="flex flex-wrap justify-between items-center gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-800">
              My Orders
            </h1>

            <Link
              href="/"
              className="inline-block mt-3 text-orange-600 font-semibold hover:text-orange-800"
            >
              ← Back to Home
            </Link>
          </div>

          <button
            onClick={fetchOrders}
            className="bg-orange-500 text-white px-4 py-2 rounded-lg font-semibold hover:bg-orange-600"
          >
            Refresh
          </button>
        </div>

        {/* Error */}
        {error && (
          <div className="bg-red-100 text-red-700 p-4 rounded-lg mb-6">
            {error}
          </div>
        )}

        {/* Empty Orders */}
        {orders.length === 0 && !error ? (
          <div className="bg-white rounded-xl shadow p-10 text-center">
            <h2 className="text-xl font-bold text-gray-700 mb-3">
              No Orders Found
            </h2>

            <p className="text-gray-500 mb-6">
              You have not placed any orders yet.
            </p>

            <Link
              href="/"
              className="inline-block bg-orange-500 text-white px-6 py-3 rounded-lg font-semibold hover:bg-orange-600"
            >
              Browse Menu
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {orders.map((order) => (
              <div
                key={order._id}
                className="bg-white rounded-xl shadow-md p-5 md:p-6"
              >
                {/* Order Header */}
                <div className="flex flex-wrap justify-between gap-3 border-b pb-4 mb-4">
                  <div>
                    <h2 className="font-bold text-lg text-gray-800">
                      Order #{order._id.slice(-8)}
                    </h2>

                    <p className="text-sm text-gray-500 mt-1">
                      {order.createdAt
                        ? new Date(order.createdAt).toLocaleString()
                        : "Date unavailable"}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <span className="bg-orange-100 text-orange-700 px-3 py-1 rounded-full text-sm font-semibold">
                      Order: {order.status || "pending"}
                    </span>

                    <span className="bg-blue-100 text-blue-700 px-3 py-1 rounded-full text-sm font-semibold">
                      Payment: {order.paymentStatus || "unpaid"}
                    </span>
                  </div>
                </div>

                {/* Ordered Items */}
                <div className="space-y-4">
                  {order.items?.map((item, index) => (
                    <div
                      key={item.menuItemId || index}
                      className="flex flex-wrap justify-between items-center gap-3 border-b border-gray-100 pb-4"
                    >
                      <div>
                        <h3 className="font-semibold text-gray-800">
                          {item.itemName}
                        </h3>

                        <p className="text-sm text-gray-500 mt-1">
                          Price: ৳{item.price} × {item.quantity}
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="font-semibold text-gray-800">
                          ৳{Number(item.price) * Number(item.quantity)}
                        </p>

                        <span className="inline-block mt-2 bg-gray-100 text-gray-700 px-3 py-1 rounded-full text-xs font-semibold">
                          Pizza Status: {item.status || "pending"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Order Footer */}
                <div className="mt-5 flex flex-wrap justify-between items-start gap-4">
                  <div>
                    <p className="text-sm text-gray-500">
                      Delivery Address
                    </p>

                    <p className="font-medium text-gray-800 mt-1">
                      {order.deliveryAddress || "Not available"}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-gray-500 text-sm">
                      Total Amount
                    </p>

                    <p className="text-2xl font-bold text-orange-600">
                      ৳{order.totalAmount ?? order.totalPrice ?? 0}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
