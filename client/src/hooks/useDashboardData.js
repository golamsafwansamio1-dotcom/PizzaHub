"use client";

import { useCallback, useEffect, useState } from "react";

import { apiFetch, apiRequest } from "@/lib/api";
import { useSession } from "@/lib/auth-client";

function initialState() {
  return { loading: true, error: "" };
}

function rejectionMessage(result, fallback) {
  if (result.status === "fulfilled") {
    return "";
  }

  return result.reason?.message || fallback;
}

export function useCustomerOrders(enabled = true) {
  const { data: session, isPending } = useSession();
  const [state, setState] = useState(() => ({ ...initialState(), orders: [] }));

  const load = useCallback(async () => {
    try {
      setState((previous) => ({ ...previous, loading: true, error: "" }));
      const result = await apiFetch("/api/orders/my-orders");
      setState({ loading: false, error: "", orders: result.data || [] });
    } catch (error) {
      setState({
        loading: false,
        error: error.message || "Unable to load your orders.",
        orders: [],
      });
    }
  }, []);

  useEffect(() => {
    if (isPending || !enabled) {
      return;
    }

    queueMicrotask(() => {
      if (session?.user) {
        load();
      } else {
        setState({ loading: false, error: "", orders: [] });
      }
    });
  }, [isPending, enabled, session?.user?.id, load]);

  return { ...state, refresh: load, authenticated: Boolean(session?.user) };
}

export function useVendorWorkspace(enabled = true) {
  const { data: session, isPending } = useSession();
  const [state, setState] = useState(() => ({
    ...initialState(),
    items: [],
    orders: [],
    premium: null,
    errors: {},
  }));

  const load = useCallback(async () => {
    setState((previous) => ({ ...previous, loading: true, error: "" }));

    const [menuResult, ordersResult, premiumResult] = await Promise.allSettled([
      apiFetch("/api/vendor/my-menu"),
      apiFetch("/api/orders/vendor-orders"),
      apiRequest("/api/stripe/subscription-status"),
    ]);

    const errors = {
      menu: rejectionMessage(menuResult, "Unable to load your menu."),
      orders: rejectionMessage(ordersResult, "Unable to load your orders."),
      premium:
        premiumResult.status === "rejected"
          ? premiumResult.reason?.message || "Unable to load subscription status."
          : premiumResult.value?.response?.ok === false
            ? premiumResult.value?.data?.message || "Unable to load subscription status."
            : "",
    };

    setState({
      loading: false,
      error: errors.menu || errors.orders,
      errors,
      items: menuResult.status === "fulfilled" ? menuResult.value.data || [] : [],
      orders: ordersResult.status === "fulfilled" ? ordersResult.value.data || [] : [],
      premium:
        premiumResult.status === "fulfilled" && premiumResult.value.response.ok
          ? premiumResult.value.data
          : null,
    });
  }, []);

  useEffect(() => {
    if (isPending || !enabled) {
      return;
    }

    queueMicrotask(() => {
      if (session?.user) {
        load();
      } else {
        setState((previous) => ({ ...previous, loading: false }));
      }
    });
  }, [isPending, enabled, session?.user?.id, load]);

  // Premium is written asynchronously by the Stripe webhook. Refresh the
  // authoritative status whenever the dashboard becomes visible again or the
  // success page confirms a verified activation.
  useEffect(() => {
    if (isPending || !enabled || !session?.user) {
      return;
    }

    const refreshWhenVisible = () => {
      if (!document.hidden) {
        load();
      }
    };
    const refreshFromPayment = () => load();

    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    window.addEventListener("pizzahub:premium-updated", refreshFromPayment);

    return () => {
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      window.removeEventListener(
        "pizzahub:premium-updated",
        refreshFromPayment
      );
    };
  }, [isPending, enabled, session?.user?.id, load]);

  return { ...state, refresh: load, authenticated: Boolean(session?.user) };
}

export function useAdminWorkspace(enabled = true) {
  const { data: session, isPending } = useSession();
  const [state, setState] = useState(() => ({
    ...initialState(),
    stats: null,
    orders: [],
    transactions: [],
    pendingMenu: [],
    users: [],
    vendors: [],
    errors: {},
  }));

  const load = useCallback(async () => {
    setState((previous) => ({ ...previous, loading: true, error: "" }));

    const [statsResult, ordersResult, transactionsResult, pendingResult, usersResult, vendorsResult] =
      await Promise.allSettled([
        apiFetch("/api/admin/stats"),
        apiFetch("/api/admin/all-orders"),
        apiFetch("/api/admin/transactions"),
        apiFetch("/api/admin/pending-menu"),
        apiFetch("/api/admin/users"),
        apiFetch("/api/admin/vendors"),
      ]);

    const errors = {
      stats: rejectionMessage(statsResult, "Unable to load platform statistics."),
      orders: rejectionMessage(ordersResult, "Unable to load orders."),
      transactions: rejectionMessage(transactionsResult, "Unable to load transactions."),
      pendingMenu: rejectionMessage(pendingResult, "Unable to load pending items."),
      users: rejectionMessage(usersResult, "Unable to load users."),
      vendors: rejectionMessage(vendorsResult, "Unable to load vendors."),
    };

    const dataFor = (result) =>
      result.status === "fulfilled" ? result.value?.data || [] : [];

    setState({
      loading: false,
      error: "",
      errors,
      stats: statsResult.status === "fulfilled" ? statsResult.value.data : null,
      orders: dataFor(ordersResult),
      transactions: dataFor(transactionsResult),
      pendingMenu: dataFor(pendingResult),
      users: dataFor(usersResult),
      vendors: dataFor(vendorsResult),
    });
  }, []);

  useEffect(() => {
    if (isPending || !enabled) {
      return;
    }

    queueMicrotask(() => {
      if (session?.user) {
        load();
      } else {
        setState((previous) => ({ ...previous, loading: false }));
      }
    });
  }, [isPending, enabled, session?.user?.id, load]);

  return { ...state, refresh: load, authenticated: Boolean(session?.user) };
}
