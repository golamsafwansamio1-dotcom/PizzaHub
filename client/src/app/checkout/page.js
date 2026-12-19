
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "@/lib/auth-client";
import { SERVER_URL as API_URL } from "@/lib/config";

export default function CheckoutPage() {
  const { data: session, isPending } = useSession();

  const [cart, setCart] = useState([]);
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [loading, setLoading] = useState(false);
  const [cartLoading, setCartLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);

  // Load Cart From MongoDB
  const loadCart = useCallback(async () => {
    try {
      setCartLoading(true);
      setMessage("");

      const response = await fetch(`${API_URL}/api/cart`, {
        method: "GET",
        credentials: "include",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Failed to load cart.");
      }

      setCart(result.data || []);
    } catch (error) {
      console.error("Load cart error:", error);
      setMessage(error.message || "Unable to load cart.");
    } finally {
      setCartLoading(false);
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
          setCartLoading(false);
        }
      }
    });
  }, [session, isPending, loadCart]);

  // Calculate Total
  const totalPrice = cart.reduce((total, item) => {
    return (
      total +
      Number(item.price || 0) * Number(item.quantity || 1)
    );
  }, 0);

  // Place Order
  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setMessage("");

    if (!session?.user) {
      setMessage("Please login before placing an order.");
      return;
    }

    if (session.user.role !== "customer") {
      setMessage("Only customers can place orders. Please login with a Customer account.");
      return;
    }

    if (!cart.length) {
      setMessage("Your cart is empty.");
      return;
    }

    if (!deliveryAddress.trim()) {
      setMessage("Please enter your delivery address.");
      return;
    }

    setLoading(true);

    try {
      // Prepare Order Items
      const items = cart.map((item) => ({
        menuItemId: String(item.menuItemId),
        quantity: Number(item.quantity || 1),
      }));

      // Create Order
      const response = await fetch(`${API_URL}/api/orders`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          items,
          deliveryAddress: deliveryAddress.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Order failed.");
      }

      // Clear MongoDB Cart After Successful Order
      let clearMessage = "";

      try {
        const clearResponse = await fetch(`${API_URL}/api/cart`, {
          method: "DELETE",
          credentials: "include",
        });

        const clearResult = await clearResponse.json();

        if (!clearResponse.ok) {
          clearMessage =
            " Your order was placed, but please check your cart.";

          console.error("Cart clear error:", clearResult);
        }
      } catch (clearError) {
        console.error("Cart clear error:", clearError);

        clearMessage =
          " Your order was placed, but please check your cart.";
      }

      setCart([]);
      window.dispatchEvent(new Event("pizzahub:cart-changed"));
      setSuccess(true);

      setMessage(
        "Your order has been placed successfully!" + clearMessage
      );
    } catch (error) {
      console.error("Place order error:", error);
      setMessage(error.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  // Loading
  if (isPending || cartLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <p className="text-xl font-semibold text-orange-600">
          Loading Checkout...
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
          Login to place your order.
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
          Customers Only
        </h1>
        <p className="text-gray-500">
          Only Customer accounts can place orders.
        </p>
      </div>
    );
  }

  // Order Success
  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 p-5">
        <div className="bg-white p-8 rounded-2xl shadow-md text-center max-w-md w-full">
          <h1 className="text-3xl font-bold text-green-600">
            Order Successful!
          </h1>

          <p className="mt-4 text-gray-600">
            {message}
          </p>

          <Link
            href="/"
            className="inline-block mt-6 bg-orange-500 hover:bg-orange-600 text-white px-6 py-3 rounded-lg"
          >
            Back to Home
          </Link>

          <Link
            href="/my-orders"
            className="inline-block mt-4 text-orange-600 font-semibold"
          >
            View My Orders
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 py-12 px-5">
      <div className="max-w-3xl mx-auto bg-white rounded-2xl shadow-md p-6 md:p-10">

        <h1 className="text-3xl font-bold text-gray-800 mb-8">
          Checkout
        </h1>

        {cart.length === 0 ? (
          <div className="text-center">
            <p className="text-gray-600 mb-5">
              Your cart is empty.
            </p>

            <Link
              href="/"
              className="bg-orange-500 hover:bg-orange-600 text-white px-6 py-3 rounded-lg"
            >
              Browse Pizzas
            </Link>
          </div>
        ) : (
          <>
            <h2 className="text-xl font-semibold mb-4">
              Order Summary
            </h2>

            {/* Cart Items */}
            <div className="space-y-4 mb-6">
              {cart.map((item, index) => (
                <div
                  key={item.menuItemId || index}
                  className="flex justify-between items-center border-b pb-3"
                >
                  <div>
                    <h3 className="font-medium text-gray-800">
                      {item.itemName || "Pizza"}
                    </h3>

                    <p className="text-sm text-gray-500">
                      Quantity: {item.quantity || 1}
                    </p>
                  </div>

                  <p className="font-semibold text-gray-800">
                    ৳
                    {Number(item.price || 0) *
                      Number(item.quantity || 1)}
                  </p>
                </div>
              ))}
            </div>

            {/* Total */}
            <div className="flex justify-between text-xl font-bold mb-8">
              <span>Total</span>

              <span className="text-orange-600">
                ৳{totalPrice}
              </span>
            </div>

            {/* Checkout Form */}
            <form onSubmit={handlePlaceOrder}>
              <label className="block font-semibold mb-2">
                Delivery Address
              </label>

              <textarea
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="Enter your full delivery address"
                rows={4}
                required
                className="w-full border border-gray-300 rounded-lg p-3 outline-none focus:border-orange-500"
              />

              {message && (
                <p className="mt-4 text-red-600">
                  {message}
                </p>
              )}

              <button
                type="submit"
                disabled={loading || cart.length === 0}
                className="w-full mt-6 bg-orange-500 hover:bg-orange-600 disabled:bg-gray-400 text-white font-semibold py-3 rounded-lg"
              >
                {loading ? "Placing Order..." : "Place Order"}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
