"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

import Icon from "@/components/Icons";
import { buttonClasses } from "@/components/ui/DashboardUI";
import { apiRequest } from "@/lib/api";
import { getSession, useSession } from "@/lib/auth-client";

const MAX_ATTEMPTS = 20;
const RETRY_DELAY_MS = 2000;

function statusPresentation(status, message) {
  if (status === "active") {
    return {
      icon: "checkCircle",
      iconClass: "bg-green-100 text-green-600",
      title: "Premium is active",
      description:
        message || "Stripe confirmed your subscription and your account is upgraded.",
      tone: "success",
    };
  }

  if (status === "error" || status === "timeout") {
    return {
      icon: "xCircle",
      iconClass: "bg-red-100 text-red-600",
      title:
        status === "timeout"
          ? "Verification is still pending"
          : "Could not verify payment",
      description:
        message ||
        "Stripe has not confirmed the subscription yet. You can retry or return to the dashboard.",
      tone: "error",
    };
  }

  if (status === "waiting-auth") {
    return {
      icon: "lock",
      iconClass: "bg-orange-100 text-orange-600",
      title: "Log in to verify your subscription",
      description:
        "Sign in with the vendor account that completed the Stripe checkout.",
      tone: "warning",
    };
  }

  return {
    icon: "clock",
    iconClass: "bg-orange-100 text-orange-600",
    title: "Verifying your subscription",
    description:
      message ||
      "Checking Stripe and your MongoDB account for the confirmed Premium subscription.",
    tone: "info",
  };
}

function PremiumSuccessContent() {
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("session_id");
  const { data: session, isPending } = useSession();

  const [status, setStatus] = useState("verifying");
  const [message, setMessage] = useState("");
  const [attempts, setAttempts] = useState(0);
  const [subscriptionStatus, setSubscriptionStatus] = useState("");

  const verify = useCallback(async () => {
    if (!session?.user?.id) {
      setStatus("waiting-auth");
      return false;
    }

    if (!sessionId) {
      setStatus("error");
      setMessage("The checkout session id is missing from this link.");
      return false;
    }

    try {
      const { response, data } = await apiRequest(
        `/api/stripe/subscription-status?session_id=${encodeURIComponent(sessionId)}`
      );

      if (!response.ok || !data?.success) {
        throw new Error(data?.message || "Unable to verify your subscription.");
      }

      setSubscriptionStatus(data.subscriptionStatus || "");

      if (data.isPremium === true) {
        setStatus("active");
        setMessage("Stripe payment verified and Premium activated.");

        try {
          await getSession();
        } catch {
          // The authoritative status came from MongoDB; session refresh is
          // only a convenience and must not block the verified result.
        }

        window.dispatchEvent(
          new CustomEvent("pizzahub:premium-updated", { detail: data })
        );
        return true;
      }

      const reason =
        data.verification?.reason ||
        "Stripe has not confirmed an active subscription yet.";
      const paymentStatus = data.verification?.paymentStatus;
      const stillConfirming =
        paymentStatus === "unpaid" ||
        /still confirming|not active yet|processing/i.test(reason);

      // Only keep polling for genuinely pending Stripe states. Ownership or
      // configuration problems should be surfaced so they can be fixed.
      setStatus(stillConfirming ? "pending" : "error");
      setMessage(reason);
      return false;
    } catch (error) {
      setStatus("error");
      setMessage(error.message || "Unable to verify your subscription.");
      return false;
    }
  }, [session?.user?.id, sessionId]);

  useEffect(() => {
    if (isPending || !session?.user) {
      return;
    }

    let cancelled = false;
    let timer;
    let count = 0;

    const run = async () => {
      const activated = await verify();

      if (cancelled || activated) {
        return;
      }

      count += 1;
      setAttempts(count);

      if (count >= MAX_ATTEMPTS) {
        setStatus("timeout");
        setMessage(
          "Premium has not been confirmed yet. Refresh this page or return to the dashboard to check again."
        );
        return;
      }

      timer = setTimeout(run, RETRY_DELAY_MS);
    };

    run();

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isPending, session?.user?.id, verify]);

  const presentation = statusPresentation(status, message);

  return (
    <main className="min-h-screen bg-[#F8FAFC] px-4 py-10 text-[#1E293B]">
      <div className="mx-auto w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-[0_18px_50px_-24px_rgba(15,23,42,0.35)] sm:p-10">
        <span
          className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ${presentation.iconClass}`}
        >
          <Icon name={presentation.icon} size={30} />
        </span>

        <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-900">
          {isPending ? "Checking your session..." : presentation.title}
        </h1>

        <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-slate-500">
          {isPending ? "Please wait a moment." : presentation.description}
        </p>

        {subscriptionStatus && (
          <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Stripe status: {subscriptionStatus}
          </p>
        )}

        {(status === "verifying" || status === "pending") && !isPending && (
          <div className="mt-6 flex items-center justify-center gap-2 text-sm font-semibold text-orange-600">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-orange-200 border-t-orange-500" />
            Checking attempt {Math.max(attempts, 1)} of {MAX_ATTEMPTS}
          </div>
        )}

        {sessionId && (
          <p className="mt-5 break-all text-xs text-slate-400">
            Checkout session: {sessionId}
          </p>
        )}

        {(status === "error" || status === "timeout") && (
          <button
            type="button"
            onClick={verify}
            className={`${buttonClasses("secondary", "md")} mt-6`}
          >
            <Icon name="refresh" size={15} />
            Retry verification
          </button>
        )}

        <div className="mt-8 grid gap-3">
          <Link
            href="/dashboard/vendor"
            className={buttonClasses("primary", "md")}
          >
            Go to Vendor Dashboard
            <Icon name="arrowRight" size={15} />
          </Link>

          <Link
            href={status === "waiting-auth" ? "/login" : "/"}
            className="text-sm font-semibold text-slate-500 transition hover:text-orange-600"
          >
            {status === "waiting-auth" ? "Login" : "Back to Home"}
          </Link>
        </div>
      </div>
    </main>
  );
}

export default function PremiumSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] text-slate-600">
          Loading payment result...
        </div>
      }
    >
      <PremiumSuccessContent />
    </Suspense>
  );
}
