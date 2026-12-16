
"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

function PremiumSuccessContent() {
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("session_id");

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-lg p-8 max-w-md w-full text-center">

        <div className="text-6xl mb-4">🎉</div>

        <h1 className="text-3xl font-bold text-green-600 mb-3">
          Payment Submitted!
        </h1>

        <p className="text-gray-600 mb-6">
          Thank you for choosing PizzaHub Premium.
          Your subscription is being verified.
        </p>

        {sessionId && (
          <p className="text-xs text-gray-400 break-all mb-6">
            Session ID: {sessionId}
          </p>
        )}

        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
          <p className="text-sm text-yellow-800">
            Premium access will activate after Stripe
            confirms your payment through the webhook.
          </p>
        </div>

        <Link
          href="/vendor/dashboard"
          className="block w-full bg-green-600 hover:bg-green-700 text-white font-semibold py-3 rounded-lg transition"
        >
          Go to Vendor Dashboard
        </Link>

        <Link
          href="/"
          className="block mt-4 text-gray-500 hover:text-green-600"
        >
          Back to Home
        </Link>

      </div>
    </div>
  );
}

export default function PremiumSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          Loading payment result...
        </div>
      }
    >
      <PremiumSuccessContent />
    </Suspense>
  );
}
