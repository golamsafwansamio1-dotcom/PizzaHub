
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { signOut } from "@/lib/auth-client";

export default function LogoutPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogout = async () => {
    try {
      setLoading(true);
      setError("");

      await signOut();

      // Full reload clears any cached session state in all mounted components.
      window.location.assign("/login");
    } catch (err) {
      console.error("Logout error:", err);
      setError("Logout failed. Please try again.");
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#fffaf4] px-5">
      <div className="w-full max-w-md rounded-3xl border border-orange-100 bg-white p-8 text-center shadow-lg">

        <div className="text-7xl">🍕</div>

        <h1 className="mt-5 text-3xl font-extrabold text-gray-900">
          PizzaHub
        </h1>

        <h2 className="mt-4 text-xl font-bold">
          Ready to Logout?
        </h2>

        <p className="mt-3 text-gray-500">
          Are you sure you want to logout from your account?
        </p>

        {error && (
          <p className="mt-4 text-sm text-red-500">
            {error}
          </p>
        )}

        <button
          onClick={handleLogout}
          disabled={loading}
          className="mt-8 w-full rounded-full bg-orange-600 px-6 py-3 font-bold text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "Logging out..." : "Yes, Logout"}
        </button>

        <button
          onClick={() => router.back()}
          disabled={loading}
          className="mt-3 w-full rounded-full border border-orange-500 px-6 py-3 font-bold text-orange-600 hover:bg-orange-50"
        >
          Cancel
        </button>

      </div>
    </main>
  );
}
