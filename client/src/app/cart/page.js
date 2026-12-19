
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "@/lib/auth-client";
import { SERVER_URL as API_URL } from "@/lib/config";

export default function CartPage() {
  const { data: session, isPending } = useSession();

  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [updatingItemId, setUpdatingItemId] = useState("");

  // Load Cart From MongoDB
  const loadCart = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(`${API_URL}/api/cart`, {
        method: "GET",
        credentials: "include",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Failed to load cart.");
      }

      setCart(result.data || []);
    } catch (err) {
      console.error("Load cart error:", err);
      setError(err.message || "Unable to load cart.");
    } finally {
      setLoading(false);
    }
  }, []);

  // Load Cart After Login
  useEffect(() => {
    queueMicrotask(() => {
      if (!isPending) {
        if (session?.user) {
          loadCart();
        } else {
          setCart([]);
          setLoading(false);
        }
      }
    });
  }, [session, isPending, loadCart]);

  // Update Cart Quantity
  const updateQuantity = async (item, newQuantity) => {
    if (newQuantity < 1 || newQuantity > 20) {
      return;
    }

    const menuItemId = String(item.menuItemId);

    try {
      setError("");
      setMessage("");
      setUpdatingItemId(menuItemId);

      const response = await fetch(
        `${API_URL}/api/cart/${encodeURIComponent(menuItemId)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            quantity: newQuantity,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Failed to update quantity.");
      }

      // Reload latest cart and refresh the shared navbar badge
      await loadCart();
      window.dispatchEvent(new Event("pizzahub:cart-changed"));
    } catch (err) {
      console.error("Update quantity error:", err);
      setError(err.message || "Unable to update quantity.");
    } finally {
      setUpdatingItemId("");
    }
  };

  // Remove Item
  const removeItem = async (menuItemId) => {
    try {
      setError("");

      const response = await fetch(
        `${API_URL}/api/cart/${encodeURIComponent(menuItemId)}`,
        {
          method: "DELETE",
          credentials: "include",
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Failed to remove item.");
      }

      setCart((previousCart) =>
        previousCart.filter(
          (item) => String(item.menuItemId) !== String(menuItemId)
        )
      );

      setMessage("Item removed from cart.");
      window.dispatchEvent(new Event("pizzahub:cart-changed"));
      setTimeout(() => setMessage(""), 2000);
    } catch (err) {
      console.error("Remove item error:", err);
      setError(err.message || "Unable to remove item.");
    }
  };

  // Clear Cart
  const clearCart = async () => {
    try {
      setError("");

      const response = await fetch(`${API_URL}/api/cart`, {
        method: "DELETE",
        credentials: "include",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Failed to clear cart.");
      }

      setCart([]);
      setMessage("Cart cleared successfully.");
      window.dispatchEvent(new Event("pizzahub:cart-changed"));
      setTimeout(() => setMessage(""), 2000);
    } catch (err) {
      console.error("Clear cart error:", err);
      setError(err.message || "Unable to clear cart.");
    }
  };

  // Calculate Total
  const totalPrice = cart.reduce((total, item) => {
    return (
      total +
      Number(item.price || 0) * Number(item.quantity || 1)
    );
  }, 0);

  // Loading
  if (isPending || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <p className="text-xl font-semibold text-orange-600">
          Loading Cart...
        </p>
      </div>
    );
  }

  // Login Required
  if (!session?.user) {
    return (
      <div className="min-h-screen bg-gray-100 flex flex-col items-center justify-center px-5">
        <h1 className="text-2xl font-bold text-gray-800 mb-3">
          Please Login First
        </h1>

        <p className="text-gray-500 mb-6">
          Login to see your personal shopping cart.
        </p>

        <Link
          href="/login"
          className="bg-orange-500 hover:bg-orange-600 text-white px-6 py-3 rounded-lg font-semibold"
        >
          Login
        </Link>

        <Link
          href="/"
          className="mt-4 text-orange-600 font-semibold"
        >
          Back to Home
        </Link>
      </div>
    );
  }

  if (session.user.role !== "customer") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-gray-100 px-5">
        <h1 className="text-2xl font-bold text-gray-800">
          Cart is for Customers
        </h1>
        <p className="text-gray-500">
          Please use a Customer account to place orders.
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 py-12 px-5">
      <div className="max-w-4xl mx-auto">

        {/* Header */}
        <div className="flex flex-wrap justify-between items-center gap-4 mb-8">
          <h1 className="text-3xl font-bold text-gray-800">
            Shopping Cart
          </h1>

          <Link
            href="/"
            className="text-orange-600 font-semibold hover:underline"
          >
            Continue Shopping
          </Link>
        </div>

        {/* Message */}
        {message && (
          <div className="bg-green-100 text-green-700 p-4 rounded-lg mb-5">
            {message}
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="bg-red-100 text-red-700 p-4 rounded-lg mb-5">
            {error}
          </div>
        )}

        {/* Empty Cart */}
        {cart.length === 0 ? (
          <div className="bg-white rounded-xl shadow p-10 text-center">
            <h2 className="text-2xl font-bold mb-3">
              Your Cart is Empty
            </h2>

            <p className="text-gray-500 mb-6">
              Add some delicious pizzas to your cart.
            </p>

            <Link
              href="/"
              className="bg-orange-500 hover:bg-orange-600 text-white px-6 py-3 rounded-lg"
            >
              Browse Menu
            </Link>
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow p-6">

            {/* Cart Items */}
            <div className="space-y-6">
              {cart.map((item, index) => (
                <div
                  key={item.menuItemId || index}
                  className="flex flex-col sm:flex-row justify-between gap-4 border-b pb-6"
                >
                  <div className="flex items-center gap-4">

                    {item.image && (
                      <img
                        src={item.image}
                        alt={item.itemName}
                        className="w-20 h-20 rounded-lg object-cover"
                      />
                    )}

                    <div>
                      <h2 className="text-lg font-bold text-gray-800">
                        {item.itemName || "Pizza"}
                      </h2>

                      <p className="text-orange-600 font-semibold mt-1">
                        ৳{Number(item.price || 0)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">

                    <button
                      onClick={() =>
                        updateQuantity(
                          item,
                          Number(item.quantity) - 1
                        )
                      }
                      disabled={
                        Number(item.quantity) <= 1 ||
                        updatingItemId === String(item.menuItemId)
                      }
                      className="w-9 h-9 bg-gray-200 rounded-lg font-bold disabled:opacity-40"
                    >
                      -
                    </button>

                    <span className="font-semibold">
                      {item.quantity}
                    </span>

                    <button
                      onClick={() =>
                        updateQuantity(
                          item,
                          Number(item.quantity) + 1
                        )
                      }
                      disabled={
                        Number(item.quantity) >= 20 ||
                        updatingItemId === String(item.menuItemId)
                      }
                      className="w-9 h-9 bg-gray-200 rounded-lg font-bold disabled:opacity-40"
                    >
                      +
                    </button>

                    <button
                      onClick={() =>
                        removeItem(item.menuItemId)
                      }
                      disabled={
                        updatingItemId === String(item.menuItemId)
                      }
                      className="text-red-600 font-semibold ml-2 disabled:opacity-40"
                    >
                      Remove
                    </button>
                  </div>

                  <p className="font-bold text-gray-800">
                    ৳
                    {Number(item.price || 0) *
                      Number(item.quantity || 1)}
                  </p>
                </div>
              ))}
            </div>

            {/* Total */}
            <div className="mt-8 border-t pt-6">
              <div className="flex justify-between text-xl font-bold">
                <span>Total</span>

                <span className="text-orange-600">
                  ৳{totalPrice}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-4 mt-6">

                <button
                  onClick={clearCart}
                  className="flex-1 border border-red-500 text-red-500 py-3 rounded-lg font-semibold hover:bg-red-50"
                >
                  Clear Cart
                </button>

                <Link
                  href="/checkout"
                  className="flex-1 text-center bg-orange-500 hover:bg-orange-600 text-white py-3 rounded-lg font-semibold"
                >
                  Proceed to Checkout
                </Link>

              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
