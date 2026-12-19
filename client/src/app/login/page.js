
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import { authClient, getSession } from "@/lib/auth-client";
import { getDashboardPath } from "@/lib/roles";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  // Show OAuth errors returned by Better Auth (e.g. ?error=state_mismatch).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const oauthError = params.get("error");
    if (oauthError) {
      // Defer the state update so the effect body stays side-effect free.
      queueMicrotask(() =>
        setError("Google sign-in failed. Please try again.")
      );
      // Clean the URL so the message doesn't persist on refresh.
      window.history.replaceState({}, "", "/login");
    }
  }, []);

  // Email Login
  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");

    try {
      setLoading(true);

      const { data, error } = await authClient.signIn.email({
        email,
        password,
      });

      if (error) {
        setError(error.message || "Login failed.");
        return;
      }

      if (!data) {
        setError("Login failed. Please try again.");
        return;
      }

      // Read the role from the new session (MongoDB-backed), never from a form.
      const session = await getSession();
      const role = session?.data?.user?.role || data.user?.role;

      if (!session?.data?.user) {
        setError("Session could not be created. Please try again.");
        return;
      }

      window.location.assign(getDashboardPath(role));
    } catch (err) {
      console.error("Email Login Error:", err);
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Google Login
  const handleGoogleLogin = async () => {
    setError("");

    try {
      setGoogleLoading(true);

      // The state cookie is validated by Better Auth (CSRF/OAuth state checks
      // stay enabled). The callback lands on a frontend route that resolves
      // the real DB role and forwards to the matching dashboard.
      const callbackURL = `${window.location.origin}/dashboard`;

      const { error } = await authClient.signIn.social({
        provider: "google",
        callbackURL,
        errorCallbackURL: `${window.location.origin}/login?error=oauth`,
      });

      if (error) {
        setError(error.message || "Google login failed.");
        setGoogleLoading(false);
      }
      // On success Better Auth performs a browser redirect to Google; no client-side navigation needed.
    } catch (err) {
      console.error("Google Login Error:", err);
      setError("Google login failed. Please try again.");
      setGoogleLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-orange-50 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-xl">

        {/* Logo */}
        <div className="mb-7 text-center">
          <Link href="/" className="text-3xl font-extrabold text-orange-600">
            🍕 PizzaHub
          </Link>

          <h2 className="mt-4 text-2xl font-bold text-gray-800">
            Welcome Back!
          </h2>

          <p className="mt-2 text-sm text-gray-500">
            Login to continue ordering your favorite pizza.
          </p>
        </div>

        {/* Google Login */}
        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={googleLoading || loading}
          className="flex w-full items-center justify-center gap-3 rounded-lg border border-gray-300 bg-white py-3 font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-60"
        >
          <span className="text-xl font-bold text-blue-600">G</span>

          {googleLoading
            ? "Connecting to Google..."
            : "Continue with Google"}
        </button>

        {/* Divider */}
        <div className="my-6 flex items-center gap-4">
          <div className="h-px flex-1 bg-gray-200" />
          <span className="text-sm text-gray-400">OR</span>
          <div className="h-px flex-1 bg-gray-200" />
        </div>

        {/* Email Login */}
        <form onSubmit={handleLogin} className="space-y-5">

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Email Address
            </label>

            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              className="w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-800 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Password
            </label>

            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-800 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
              required
            />
          </div>

          {/* Error */}
          {error && (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
              {error}
            </p>
          )}

          {/* Login Button */}
          <button
            type="submit"
            disabled={loading || googleLoading}
            className="w-full rounded-lg bg-orange-600 py-3 font-semibold text-white transition hover:bg-orange-700 disabled:opacity-60"
          >
            {loading ? "Logging in..." : "Login"}
          </button>
        </form>

        {/* Register */}
        <p className="mt-6 text-center text-sm text-gray-600">
          Don&apos;t have an account?{" "}
          <Link
            href="/register"
            className="font-semibold text-orange-600 hover:underline"
          >
            Create Account
          </Link>
        </p>

      </div>
    </main>
  );
}
