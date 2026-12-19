"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import Icon from "@/components/Icons";
import { apiFetch } from "@/lib/api";
import { signOut, useSession } from "@/lib/auth-client";
import {
  getDashboardPath,
  getRoleLabel,
  ROLE_CUSTOMER,
} from "@/lib/roles";
import { buttonClasses } from "@/components/ui/DashboardUI";

const NAV_LINKS = [
  { href: "/", label: "Home", match: (path) => path === "/" },
  {
    href: "/#categories",
    label: "Browse Pizzas",
    match: (path) => path === "/" || path.startsWith("/menu"),
  },
];

function Avatar({ name, email, size = "md" }) {
  const value = String(name || email || "?").trim();
  const parts = value.split(/[\s@._-]+/).filter(Boolean);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
      : value.slice(0, 2).toUpperCase() || "?";

  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-orange-400 to-orange-600 font-bold text-white shadow-sm ${
        size === "sm" ? "h-8 w-8 text-[11px]" : "h-9 w-9 text-xs"
      }`}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}

export default function Navbar() {
  const pathname = usePathname();
  const { data: session, isPending } = useSession();
  const user = session?.user;
  const role = user?.role;
  const dashboardPath = getDashboardPath(role);

  const [cartCount, setCartCount] = useState(0);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const profileRef = useRef(null);

  const refreshCartCount = useCallback(async () => {
    if (role !== ROLE_CUSTOMER) {
      setCartCount(0);
      return;
    }

    try {
      const result = await apiFetch("/api/cart");
      const items = result.data || [];

      setCartCount(
        items.reduce(
          (total, item) => total + Number(item.quantity || 0),
          0
        )
      );
    } catch {
      setCartCount(0);
    }
  }, [role]);

  useEffect(() => {
    if (!isPending) {
      queueMicrotask(() => refreshCartCount());
    }
  }, [isPending, refreshCartCount]);

  useEffect(() => {
    window.addEventListener("pizzahub:cart-changed", refreshCartCount);

    return () =>
      window.removeEventListener("pizzahub:cart-changed", refreshCartCount);
  }, [refreshCartCount]);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setProfileOpen(false);
        setMobileOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setProfileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) {
      return undefined;
    }

    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  const requestDashboardSection = (id) => {
    window.dispatchEvent(
      new CustomEvent("pizzahub:dashboard-section", { detail: { id } })
    );
  };

  const handleLogout = async () => {
    try {
      setLoggingOut(true);
      await signOut();
      window.location.assign("/login");
    } catch (error) {
      console.error("Logout error:", error);
      setLoggingOut(false);
    }
  };

  const dashboardLink = (
    <Link
      href={dashboardPath}
      onClick={() => requestDashboardSection("overview")}
      className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
        pathname.startsWith("/dashboard")
          ? "bg-orange-500 text-white shadow-sm shadow-orange-200"
          : "bg-orange-500 text-white hover:bg-orange-600"
      }`}
    >
      <Icon name="dashboard" size={16} />
      <span className="hidden sm:inline">{getRoleLabel(role)} Dashboard</span>
      <span className="sm:hidden">Dashboard</span>
    </Link>
  );

  return (
    <header className="sticky top-0 z-50 h-[72px] border-b border-slate-200 bg-white/95 backdrop-blur-md">
      <nav className="mx-auto flex h-full max-w-[1500px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8" aria-label="Main navigation">
        <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="PizzaHub home">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500 text-white shadow-sm shadow-orange-200">
            <Icon name="pizza" size={22} strokeWidth={1.9} />
          </span>
          <span className="text-xl font-extrabold tracking-tight text-slate-800">
            Pizza<span className="text-orange-500">Hub</span>
          </span>
        </Link>

        <div className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                link.match(pathname)
                  ? "bg-orange-50 text-orange-600"
                  : "text-slate-600 hover:bg-slate-100 hover:text-orange-600"
              }`}
            >
              {link.label}
            </Link>
          ))}

          {user && pathname.startsWith("/dashboard") && (
            <Link
              href={dashboardPath}
              className="rounded-xl bg-orange-50 px-4 py-2 text-sm font-semibold text-orange-600"
            >
              Dashboard
            </Link>
          )}
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {isPending ? (
            <span className="hidden text-sm text-slate-400 sm:inline">
              Loading...
            </span>
          ) : (
            <>
              {user ? (
                <>
                  {role === ROLE_CUSTOMER && (
                    <Link
                      href="/cart"
                      aria-label={`Cart, ${cartCount} items`}
                      className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:border-orange-300 hover:bg-orange-50 hover:text-orange-600"
                    >
                      <Icon name="cart" size={19} />
                      {cartCount > 0 && (
                        <span className="absolute -right-1.5 -top-1.5 flex min-w-[20px] items-center justify-center rounded-full bg-orange-500 px-1.5 text-[10px] font-bold text-white ring-2 ring-white">
                          {cartCount > 99 ? "99+" : cartCount}
                        </span>
                      )}
                    </Link>
                  )}

                  <div className="hidden sm:block">{dashboardLink}</div>

                  <div className="relative" ref={profileRef}>
                    <button
                      type="button"
                      onClick={() => setProfileOpen((open) => !open)}
                      aria-haspopup="menu"
                      aria-expanded={profileOpen}
                      className="flex items-center gap-2 rounded-xl p-1 transition hover:bg-slate-100"
                    >
                      <Avatar name={user.name} email={user.email} />
                      <span className="hidden max-w-[130px] truncate text-sm font-semibold text-slate-700 xl:block">
                        {user.name || user.email}
                      </span>
                      <Icon
                        name="chevronDown"
                        size={15}
                        className={`hidden text-slate-400 transition sm:block ${
                          profileOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>

                    {profileOpen && (
                      <div
                        role="menu"
                        className="absolute right-0 top-[calc(100%+10px)] w-64 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
                      >
                        <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-4">
                          <Avatar name={user.name} email={user.email} />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-slate-800">
                              {user.name || "PizzaHub user"}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                              {user.email}
                            </p>
                          </div>
                        </div>

                        <div className="p-2">
                          <div className="px-3 py-2">
                            <span className="inline-flex rounded-full bg-orange-50 px-2.5 py-1 text-xs font-bold capitalize text-orange-600 ring-1 ring-orange-100">
                              {getRoleLabel(role)} account
                            </span>
                          </div>

                          <Link
                            href={`${dashboardPath}?section=overview`}
                            role="menuitem"
                            onClick={() => {
                              requestDashboardSection("overview");
                              setProfileOpen(false);
                            }}
                            className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-800"
                          >
                            <Icon name="dashboard" size={16} />
                            Dashboard
                          </Link>

                          <Link
                            href={`${dashboardPath}?section=profile`}
                            role="menuitem"
                            onClick={() => {
                              requestDashboardSection("profile");
                              setProfileOpen(false);
                            }}
                            className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-800"
                          >
                            <Icon name="user" size={16} />
                            My profile
                          </Link>

                          <button
                            type="button"
                            role="menuitem"
                            onClick={handleLogout}
                            disabled={loggingOut}
                            className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-60"
                          >
                            <Icon name="logout" size={16} />
                            {loggingOut ? "Logging out..." : "Logout"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <Link href="/login" className={`${buttonClasses("secondary", "sm")} hidden sm:inline-flex`}>
                    Login
                  </Link>
                  <Link href="/register" className={buttonClasses("primary", "sm")}>
                    Sign Up
                  </Link>
                </>
              )}
            </>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-100 lg:hidden"
          >
            <Icon name={mobileOpen ? "close" : "menu"} size={20} />
          </button>
        </div>
      </nav>

      {mobileOpen && (
        <div className="fixed inset-0 top-[72px] z-40 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 cursor-default bg-slate-900/40 backdrop-blur-sm"
          />

          <div className="relative mx-3 mt-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
            <div className="space-y-1">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.label}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold ${
                    link.match(pathname)
                      ? "bg-orange-50 text-orange-600"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <Icon name={link.label === "Home" ? "home" : "pizza"} size={17} />
                  {link.label}
                </Link>
              ))}

              {user ? (
                <>
                  <Link
                    href={`${dashboardPath}?section=overview`}
                    onClick={() => {
                      requestDashboardSection("overview");
                      setMobileOpen(false);
                    }}
                    className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    <Icon name="dashboard" size={17} />
                    {getRoleLabel(role)} Dashboard
                  </Link>

                  {role === ROLE_CUSTOMER && (
                    <Link
                      href="/cart"
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-100"
                    >
                      <Icon name="cart" size={17} />
                      Cart ({cartCount})
                    </Link>
                  )}

                  <div className="mt-2 border-t border-slate-100 px-4 pt-3">
                    <p className="truncate text-sm font-bold text-slate-800">
                      {user.name || user.email}
                    </p>
                    <p className="truncate text-xs text-slate-500">{user.email}</p>
                  </div>

                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={loggingOut}
                    className="mt-1 flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
                  >
                    <Icon name="logout" size={17} />
                    {loggingOut ? "Logging out..." : "Logout"}
                  </button>
                </>
              ) : (
                <div className="grid gap-2 border-t border-slate-100 px-2 pt-3">
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className={buttonClasses("secondary", "md")}
                  >
                    Login
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMobileOpen(false)}
                    className={buttonClasses("primary", "md")}
                  >
                    Sign Up
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
