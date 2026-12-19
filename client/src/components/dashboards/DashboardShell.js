"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";

import Icon from "@/components/Icons";
import { signOut, useSession } from "@/lib/auth-client";
import {
  getDashboardConfig,
  dashboardPathForRole,
} from "@/lib/dashboard";
import { getRoleLabel, ROLE_CUSTOMER } from "@/lib/roles";

function initialsFor(nameOrEmail) {
  const value = String(nameOrEmail || "?").trim();

  if (!value) {
    return "?";
  }

  const parts = value.split(/[\s@._-]+/).filter(Boolean);

  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }

  return value.slice(0, 2).toUpperCase();
}

export function DashboardSection({ id, title, description, icon, action, children, className = "" }) {
  return (
    <section
      id={id}
      className={`scroll-mt-28 space-y-5 ${className}`}
      aria-labelledby={id ? `${id}-heading` : undefined}
    >
      {(title || description || action) && (
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              {icon && (
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-500 ring-1 ring-orange-100">
                  <Icon name={icon} size={20} />
                </span>
              )}
              <div>
                <h2
                  id={id ? `${id}-heading` : undefined}
                  className="text-xl font-bold tracking-tight text-slate-800 sm:text-2xl"
                >
                  {title}
                </h2>
                {description && (
                  <p className="mt-1 text-sm leading-6 text-slate-500">
                    {description}
                  </p>
                )}
              </div>
            </div>
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

function SidebarNav({ role, activeSection, onNavigate }) {
  const config = getDashboardConfig(role);

  return (
    <nav className="flex flex-col gap-1" aria-label="Dashboard sections">
      <p className="px-3 pb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">
        Workspace
      </p>

      {config.sections.map((section) => {
        const active = section.id === activeSection;

        return (
          <button
            key={section.id}
            type="button"
            onClick={() => onNavigate(section.id)}
            aria-current={active ? "page" : undefined}
            className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition ${
              active
                ? "bg-orange-500 text-white shadow-sm shadow-orange-200"
                : "text-slate-600 hover:bg-orange-50 hover:text-orange-600"
            }`}
          >
            <Icon
              name={section.icon}
              size={18}
              className={active ? "text-white" : "text-slate-400 group-hover:text-orange-500"}
            />
            <span className="min-w-0 flex-1 truncate">{section.label}</span>
            {active && <Icon name="chevronRight" size={15} />}
          </button>
        );
      })}
    </nav>
  );
}

function SidebarFooter({ user, onLogout, loggingOut }) {
  if (!user) {
    return null;
  }

  return (
    <div className="border-t border-slate-200 p-4">
      <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange-500 text-sm font-bold text-white">
          {initialsFor(user.name || user.email)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-slate-800">
            {user.name || "PizzaHub user"}
          </p>
          <p className="truncate text-xs text-slate-500">{user.email}</p>
        </div>
      </div>

      <button
        type="button"
        onClick={onLogout}
        disabled={loggingOut}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-60"
      >
        <Icon name="logout" size={16} />
        {loggingOut ? "Logging out..." : "Logout"}
      </button>
    </div>
  );
}

export default function DashboardShell({ role = ROLE_CUSTOMER, actions, children }) {
  const { data: session } = useSession();
  const user = session?.user;
  const config = getDashboardConfig(role);
  const [activeSection, setActiveSection] = useState("overview");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const firstRender = useRef(true);

  const sectionIds = useMemo(
    () => config.sections.map((section) => section.id),
    [config.sections]
  );

  const goToSection = useCallback(
    (id, updateHistory = true) => {
      setActiveSection(id);
      setDrawerOpen(false);

      if (updateHistory) {
        const url = new URL(window.location.href);
        url.searchParams.set("section", id);
        window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
      }

      window.requestAnimationFrame(() => {
        document.getElementById(id)?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      });
    },
    []
  );

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("section");

    if (requested && sectionIds.includes(requested)) {
      setActiveSection(requested);
      window.requestAnimationFrame(() => {
        document.getElementById(requested)?.scrollIntoView({ block: "start" });
      });
    }
  }, [sectionIds]);

  useEffect(() => {
    const handleSectionRequest = (event) => {
      const id = event.detail?.id;

      if (id && sectionIds.includes(id)) {
        goToSection(id, false);
      }
    };

    window.addEventListener("pizzahub:dashboard-section", handleSectionRequest);

    return () =>
      window.removeEventListener(
        "pizzahub:dashboard-section",
        handleSectionRequest
      );
  }, [goToSection, sectionIds]);

  useEffect(() => {
    const nodes = sectionIds
      .map((id) => document.getElementById(id))
      .filter(Boolean);

    if (!nodes.length || typeof IntersectionObserver === "undefined") {
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (firstRender.current) {
          firstRender.current = false;
          return;
        }

        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];

        if (visible?.target?.id) {
          setActiveSection(visible.target.id);
        }
      },
      {
        rootMargin: "-100px 0px -60% 0px",
        threshold: [0, 0.1, 0.5],
      }
    );

    nodes.forEach((node) => observer.observe(node));

    return () => observer.disconnect();
  }, [sectionIds, children]);

  useEffect(() => {
    if (!drawerOpen) {
      return undefined;
    }

    const handleKey = (event) => {
      if (event.key === "Escape") {
        setDrawerOpen(false);
      }
    };

    document.addEventListener("keydown", handleKey);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = "";
    };
  }, [drawerOpen]);

  const handleLogout = async () => {
    try {
      setLoggingOut(true);
      await signOut();
      window.location.assign("/login");
    } catch (error) {
      console.error("Dashboard logout error:", error);
      setLoggingOut(false);
    }
  };

  const activeMeta = config.sections.find((section) => section.id === activeSection) || config.sections[0];
  const firstName = String(user?.name || "").trim().split(/\s+/)[0];

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F8FAFC] text-slate-800">
      {/* Desktop sidebar */}
      <aside className="fixed bottom-0 left-0 top-[72px] z-40 hidden w-[276px] flex-col overflow-hidden border-r border-slate-200 bg-white lg:flex">
        <div className="border-b border-slate-200 px-6 py-6">
          <Link
            href={dashboardPathForRole(role)}
            className="flex items-center gap-3"
            onClick={() => goToSection("overview")}
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500 text-white shadow-sm shadow-orange-200">
              <Icon name="dashboard" size={20} />
            </span>
            <span>
              <span className="block text-xs font-bold uppercase tracking-[0.16em] text-orange-500">
                {config.eyebrow}
              </span>
              <span className="block text-base font-extrabold text-slate-800">
                {getRoleLabel(role)} Space
              </span>
            </span>
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-5">
          <SidebarNav
            role={role}
            activeSection={activeSection}
            onNavigate={goToSection}
          />
        </div>

        <SidebarFooter
          user={user}
          onLogout={handleLogout}
          loggingOut={loggingOut}
        />
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-[110] lg:hidden">
          <button
            type="button"
            aria-label="Close dashboard menu"
            onClick={() => setDrawerOpen(false)}
            className="absolute inset-0 cursor-default bg-slate-900/50 backdrop-blur-sm"
          />

          <aside className="absolute inset-y-0 left-0 flex w-[min(320px,88vw)] flex-col border-r border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-500 text-white">
                  <Icon name="pizza" size={19} />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-orange-500">
                    {config.eyebrow}
                  </p>
                  <p className="text-sm font-bold text-slate-800">
                    {getRoleLabel(role)} Space
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-5">
              <SidebarNav
                role={role}
                activeSection={activeSection}
                onNavigate={goToSection}
              />
            </div>

            <SidebarFooter
              user={user}
              onLogout={handleLogout}
              loggingOut={loggingOut}
            />
          </aside>
        </div>
      )}

      {/* Main content */}
      <div className="lg:pl-[276px]">
        <div className="border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open dashboard menu"
              className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700"
            >
              <Icon name="menu" size={18} />
              Menu
            </button>

            <span className="truncate text-sm font-semibold text-slate-600">
              {activeMeta.label}
            </span>

            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-100 text-xs font-bold text-orange-600">
              {initialsFor(user?.name || user?.email)}
            </span>
          </div>
        </div>

        <main className="mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <header className="relative mb-8 overflow-hidden rounded-3xl border border-orange-100 bg-gradient-to-br from-orange-50 via-white to-white px-6 py-7 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_36px_rgba(15,23,42,0.05)] sm:px-9 sm:py-9">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full bg-orange-100/70 blur-2xl"
            />
            <div className="relative flex flex-wrap items-end justify-between gap-6">
              <div className="min-w-0 max-w-2xl">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-500">
                  {config.eyebrow}
                </p>
                <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-800 sm:text-4xl">
                  {firstName ? `Hello, ${firstName}` : config.title}
                </h1>
                <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base">
                  {config.description}
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 ring-1 ring-slate-200">
                    <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
                    Session active
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 ring-1 ring-slate-200">
                    <Icon name="shield" size={13} />
                    {getRoleLabel(role)} access
                  </span>
                </div>
              </div>

              {actions && (
                <div className="relative flex flex-wrap items-center gap-3">{actions}</div>
              )}
            </div>
          </header>

          <div className="space-y-10">{children}</div>

          <footer className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 py-6 text-xs text-slate-400">
            <p>PizzaHub · {getRoleLabel(role)} workspace</p>
            <Link href="/" className="font-semibold text-slate-500 hover:text-orange-500">
              Back to storefront
            </Link>
          </footer>
        </main>
      </div>
    </div>
  );
}
