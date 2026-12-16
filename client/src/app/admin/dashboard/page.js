
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const API_URL = process.env.NEXT_PUBLIC_SERVER_URL;

export default function AdminDashboard() {
  const [menuItems, setMenuItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [processingId, setProcessingId] = useState(null);

  // Load Pending Menu Items
  const fetchPendingItems = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `${API_URL}/api/admin/pending-menu`,
        { credentials: "include" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to load pending items.");
      }

      setMenuItems(data.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPendingItems();
  }, []);

  // Approve Menu Item
  const handleApprove = async (id) => {
    try {
      setProcessingId(id);
      setError("");
      setMessage("");

      const response = await fetch(
        `${API_URL}/api/admin/approve-menu/${id}`,
        {
          method: "PATCH",
          credentials: "include",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Approval failed.");
      }

      setMessage("Pizza approved successfully!");
      await fetchPendingItems();
    } catch (err) {
      setError(err.message);
    } finally {
      setProcessingId(null);
    }
  };

  // Reject Menu Item
  const handleReject = async (id) => {
    const reason = window.prompt(
      "Enter the reason for rejecting this pizza:"
    );

    if (!reason || !reason.trim()) {
      return;
    }

    try {
      setProcessingId(id);
      setError("");
      setMessage("");

      const response = await fetch(
        `${API_URL}/api/admin/reject-menu/${id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            reason: reason.trim(),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Rejection failed.");
      }

      setMessage("Pizza rejected successfully!");
      await fetchPendingItems();
    } catch (err) {
      setError(err.message);
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <main className="min-h-screen bg-orange-50 px-4 py-10">
      <div className="mx-auto max-w-7xl">

        {/* Header */}
        <div className="mb-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-gray-900">
              Admin Dashboard
            </h1>
            <p className="mt-2 text-gray-600">
              Review and manage vendor menu submissions.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/admin/orders"
              className="rounded-full bg-orange-600 px-6 py-3 font-semibold text-white shadow hover:bg-orange-700"
            >
              Manage Orders
            </Link>

            <Link
              href="/"
              className="rounded-full bg-white px-6 py-3 font-semibold text-orange-600 shadow hover:bg-orange-100"
            >
              Back to Home
            </Link>
          </div>
        </div>

        {/* Statistics */}
        <div className="mb-8 rounded-2xl bg-white p-6 shadow">
          <p className="text-gray-500">Pending Approval</p>
          <h2 className="mt-2 text-4xl font-bold text-orange-600">
            {menuItems.length}
          </h2>
        </div>

        {/* Messages */}
        {message && (
          <div className="mb-6 rounded-xl bg-green-100 p-4 text-green-700">
            {message}
          </div>
        )}

        {error && (
          <div className="mb-6 rounded-xl bg-red-100 p-4 text-red-700">
            {error}
          </div>
        )}

        {/* Pending Items */}
        <section>
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-2xl font-bold text-gray-900">
              Pending Menu Items
            </h2>

            <button
              onClick={fetchPendingItems}
              disabled={loading}
              className="rounded-full border border-orange-500 px-5 py-2 font-semibold text-orange-600 hover:bg-orange-100 disabled:opacity-50"
            >
              Refresh
            </button>
          </div>

          {loading ? (
            <p className="py-10 text-center text-gray-500">
              Loading pending items...
            </p>
          ) : menuItems.length === 0 ? (
            <div className="rounded-2xl bg-white p-10 text-center shadow">
              <h3 className="text-xl font-bold text-gray-800">
                No Pending Items
              </h3>
              <p className="mt-2 text-gray-500">
                All submitted menu items have been reviewed.
              </p>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {menuItems.map((item) => (
                <div
                  key={item._id}
                  className="overflow-hidden rounded-2xl bg-white shadow"
                >
                  <img
                    src={item.image}
                    alt={item.itemName}
                    className="h-52 w-full object-cover"
                  />

                  <div className="p-5">
                    <span className="rounded-full bg-yellow-100 px-3 py-1 text-xs font-bold text-yellow-700">
                      Pending
                    </span>

                    <h3 className="mt-4 text-xl font-bold text-gray-900">
                      {item.itemName}
                    </h3>

                    <p className="mt-2 text-sm text-gray-500">
                      {item.description}
                    </p>

                    <p className="mt-3 font-bold text-orange-600">
                      ৳{item.price}
                    </p>

                    <p className="mt-1 text-sm text-gray-500">
                      Category: {item.category}
                    </p>

                    <p className="text-sm text-gray-500">
                      Location: {item.location}
                    </p>

                    <div className="mt-6 flex gap-3">
                      <button
                        onClick={() => handleApprove(item._id)}
                        disabled={processingId === item._id}
                        className="flex-1 rounded-full bg-green-600 px-4 py-3 font-bold text-white hover:bg-green-700 disabled:opacity-50"
                      >
                        {processingId === item._id
                          ? "Please wait..."
                          : "Approve"}
                      </button>

                      <button
                        onClick={() => handleReject(item._id)}
                        disabled={processingId === item._id}
                        className="flex-1 rounded-full bg-red-600 px-4 py-3 font-bold text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
