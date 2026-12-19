"use client";

import { useEffect, useRef, useState } from "react";

import Icon from "@/components/Icons";

export function Card({ as: Component = "section", className = "", children }) {
  return (
    <Component
      className={`rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_rgba(15,23,42,0.04)] ${className}`}
    >
      {children}
    </Component>
  );
}

export function SectionHeading({ eyebrow, title, description, action, icon }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
      <div className="flex min-w-0 items-start gap-3">
        {icon && (
          <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-500">
            <Icon name={icon} size={20} />
          </span>
        )}
        <div className="min-w-0">
          {eyebrow && (
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-orange-500">
              {eyebrow}
            </p>
          )}
          <h2 className="text-xl font-bold tracking-tight text-slate-800 sm:text-2xl">
            {title}
          </h2>
          {description && (
            <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">
              {description}
            </p>
          )}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

const STAT_TONES = {
  orange: "bg-orange-50 text-orange-500 ring-orange-100",
  green: "bg-green-50 text-green-600 ring-green-100",
  amber: "bg-amber-50 text-amber-600 ring-amber-100",
  blue: "bg-blue-50 text-blue-600 ring-blue-100",
  red: "bg-red-50 text-red-600 ring-red-100",
  slate: "bg-slate-100 text-slate-600 ring-slate-200",
};

const STAT_VALUE_TONES = {
  orange: "text-slate-800",
  green: "text-green-600",
  amber: "text-amber-600",
  blue: "text-blue-600",
  red: "text-red-600",
  slate: "text-slate-800",
};

export function StatCard({
  label,
  value,
  hint,
  icon = "activity",
  tone = "orange",
  loading = false,
}) {
  // Accept the original StatCard tone names as aliases.
  const resolvedTone =
    tone === "yellow" ? "amber" : tone === "gray" ? "slate" : tone;

  return (
    <Card className="group p-5 transition duration-200 hover:-translate-y-0.5 hover:border-orange-200 hover:shadow-[0_12px_32px_rgba(15,23,42,0.08)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {label}
          </p>
          {loading ? (
            <Skeleton className="mt-3 h-8 w-16" />
          ) : (
            <p
              className={`mt-2 break-words text-2xl font-extrabold tracking-tight sm:text-[28px] ${STAT_VALUE_TONES[resolvedTone] || STAT_VALUE_TONES.orange}`}
            >
              {value ?? "—"}
            </p>
          )}
          {hint && !loading && (
            <p className="mt-2 text-xs leading-5 text-slate-500">{hint}</p>
          )}
        </div>
        <span
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 ${STAT_TONES[resolvedTone] || STAT_TONES.orange}`}
        >
          <Icon name={icon} size={20} />
        </span>
      </div>
    </Card>
  );
}

const STATUS_STYLES = {
  pending: "bg-amber-50 text-amber-700 ring-amber-200",
  preparing: "bg-blue-50 text-blue-700 ring-blue-200",
  ready: "bg-orange-50 text-orange-700 ring-orange-200",
  delivered: "bg-green-50 text-green-700 ring-green-200",
  completed: "bg-green-50 text-green-700 ring-green-200",
  approved: "bg-green-50 text-green-700 ring-green-200",
  active: "bg-green-50 text-green-700 ring-green-200",
  paid: "bg-green-50 text-green-700 ring-green-200",
  cancelled: "bg-red-50 text-red-700 ring-red-200",
  rejected: "bg-red-50 text-red-700 ring-red-200",
  unpaid: "bg-slate-100 text-slate-600 ring-slate-200",
  unknown: "bg-slate-100 text-slate-600 ring-slate-200",
};

export function StatusBadge({ status, label, className = "" }) {
  const value = String(status || "pending").toLowerCase();
  const style = STATUS_STYLES[value] || STATUS_STYLES.unknown;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ring-inset ${style} ${className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {label || value.replace(/_/g, " ")}
    </span>
  );
}

export function Skeleton({ className = "" }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-lg bg-slate-200/80 ${className}`}
    />
  );
}

export function StatsSkeleton({ count = 4 }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: count }).map((_, index) => (
        <Card key={index} className="p-5">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-4 h-8 w-16" />
          <Skeleton className="mt-3 h-3 w-32" />
        </Card>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5 }) {
  return (
    <Card className="overflow-hidden">
      <div className="border-b border-slate-200 px-5 py-4">
        <Skeleton className="h-4 w-40" />
      </div>
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className="flex items-center gap-4 px-5 py-4">
            <Skeleton className="h-10 w-10 rounded-xl" />
            <Skeleton className="h-4 flex-1 max-w-xs" />
            <Skeleton className="hidden h-4 w-24 sm:block" />
            <Skeleton className="h-6 w-16 rounded-full" />
          </div>
        ))}
      </div>
    </Card>
  );
}

export function EmptyState({ icon = "package", title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-14 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-orange-500 shadow-sm ring-1 ring-slate-200">
        <Icon name={icon} size={26} />
      </span>
      <h3 className="mt-4 text-base font-bold text-slate-800">{title}</h3>
      {description && (
        <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-red-200 bg-red-50/70 px-6 py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-red-600 shadow-sm">
        <Icon name="alert" size={24} />
      </span>
      <h3 className="mt-4 text-base font-bold text-slate-800">
        Something went wrong
      </h3>
      <p className="mt-2 max-w-md text-sm text-red-700">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 transition hover:ring-orange-300"
        >
          <Icon name="refresh" size={15} />
          Try again
        </button>
      )}
    </div>
  );
}

const ALERT_TONES = {
  info: {
    wrapper: "border-blue-200 bg-blue-50/70 text-blue-800",
    icon: "info",
  },
  success: {
    wrapper: "border-green-200 bg-green-50/70 text-green-800",
    icon: "checkCircle",
  },
  warning: {
    wrapper: "border-amber-200 bg-amber-50/70 text-amber-800",
    icon: "alert",
  },
  error: {
    wrapper: "border-red-200 bg-red-50/70 text-red-800",
    icon: "alert",
  },
};

export function Alert({ tone = "info", title, children, className = "" }) {
  const config = ALERT_TONES[tone] || ALERT_TONES.info;

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${config.wrapper} ${className}`}
    >
      <Icon name={config.icon} size={18} className="mt-0.5 shrink-0" />
      <div className="min-w-0 leading-6">
        {title && <p className="font-semibold">{title}</p>}
        {children}
      </div>
    </div>
  );
}

export const buttonClasses = (variant = "primary", size = "md") => {
  const variants = {
    primary:
      "bg-orange-500 text-white shadow-sm shadow-orange-200 hover:bg-orange-600 focus-visible:outline-orange-500",
    secondary:
      "border border-slate-200 bg-white text-slate-700 hover:border-orange-300 hover:text-orange-600",
    ghost: "text-slate-600 hover:bg-slate-100 hover:text-slate-800",
    danger:
      "border border-red-200 bg-white text-red-600 hover:bg-red-50 hover:border-red-300",
    success: "bg-green-600 text-white hover:bg-green-700",
    dark: "bg-slate-800 text-white hover:bg-slate-900",
  };
  const sizes = {
    sm: "px-3 py-1.5 text-xs",
    md: "px-4 py-2.5 text-sm",
    lg: "px-6 py-3 text-sm",
  };

  return `inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition duration-200 disabled:cursor-not-allowed disabled:opacity-60 ${variants[variant] || variants.primary} ${sizes[size] || sizes.md}`;
};

export function MiniBarChart({ data = [], valueFormatter = (value) => value }) {
  const max = Math.max(1, ...data.map((item) => Number(item.value) || 0));

  if (!data.length) {
    return (
      <EmptyState
        icon="chart"
        title="No data to chart yet"
        description="Real activity will appear here once records are available."
      />
    );
  }

  return (
    <div>
      <div className="flex h-48 items-end gap-2 sm:gap-3">
        {data.map((item, index) => {
          const value = Number(item.value) || 0;
          const height = Math.max(value > 0 ? 8 : 2, (value / max) * 100);

          return (
            <div
              key={`${item.label}-${index}`}
              className="flex h-full min-w-0 flex-1 flex-col justify-end gap-2"
              title={`${item.label}: ${valueFormatter(value)}`}
            >
              <span className="truncate text-center text-[10px] font-semibold text-slate-500 sm:text-xs">
                {valueFormatter(value)}
              </span>
              <div className="flex h-full items-end">
                <div
                  className="w-full rounded-t-lg bg-gradient-to-t from-orange-500 to-amber-400 transition-all duration-300 hover:from-orange-600 hover:to-orange-400"
                  style={{ height: `${height}%` }}
                />
              </div>
              <span className="truncate text-center text-[10px] font-medium text-slate-500 sm:text-xs">
                {item.label}
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-4 h-px bg-slate-200" />
    </div>
  );
}

const DONUT_COLORS = {
  pending: "#F59E0B",
  preparing: "#3B82F6",
  ready: "#F97316",
  delivered: "#16A34A",
  cancelled: "#EF4444",
};

export function StatusDonut({ counts = {}, total = 0 }) {
  const entries = Object.entries(counts).filter(([, value]) => value > 0);
  const sum = total || entries.reduce((acc, [, value]) => acc + value, 0);

  if (!sum) {
    return (
      <EmptyState
        icon="activity"
        title="No order activity yet"
        description="Order status breakdown will appear here as orders arrive."
      />
    );
  }

  let offset = 0;
  const gradient = entries
    .map(([status, value]) => {
      const start = (offset / sum) * 100;
      offset += value;
      const end = (offset / sum) * 100;
      return `${DONUT_COLORS[status] || "#94A3B8"} ${start}% ${end}%`;
    })
    .join(", ");

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:justify-center">
      <div
        className="relative h-40 w-40 shrink-0 rounded-full"
        style={{ background: `conic-gradient(${gradient})` }}
        role="img"
        aria-label="Order status breakdown"
      >
        <div className="absolute inset-4 flex flex-col items-center justify-center rounded-full bg-white text-center shadow-inner">
          <span className="text-2xl font-extrabold text-slate-800">{sum}</span>
          <span className="text-xs text-slate-500">total orders</span>
        </div>
      </div>

      <ul className="w-full max-w-xs space-y-2">
        {entries.map(([status, value]) => (
          <li
            key={status}
            className="flex items-center justify-between gap-3 text-sm capitalize"
          >
            <span className="flex items-center gap-2 text-slate-600">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ background: DONUT_COLORS[status] || "#94A3B8" }}
              />
              {status}
            </span>
            <span className="font-semibold text-slate-800">{value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "danger",
  loading = false,
  requireInput = false,
  inputLabel = "Reason",
  inputPlaceholder = "Please provide a reason",
  onConfirm,
  onCancel,
}) {
  const [inputValue, setInputValue] = useState("");
  const confirmRef = useRef(null);

  useEffect(() => {
    if (!open) {
      setInputValue("");
      return;
    }

    const handleKey = (event) => {
      if (event.key === "Escape" && !loading) {
        onCancel?.();
      }
    };

    document.addEventListener("keydown", handleKey);
    document.body.style.overflow = "hidden";

    const focusTimer = window.setTimeout(() => confirmRef.current?.focus(), 0);

    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = "";
      window.clearTimeout(focusTimer);
    };
  }, [open, loading, onCancel]);

  if (!open) {
    return null;
  }

  const confirmTone =
    tone === "danger" ? buttonClasses("danger", "md") : buttonClasses("primary", "md");

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close dialog"
        tabIndex={-1}
        onClick={() => !loading && onCancel?.()}
        className="absolute inset-0 cursor-default bg-slate-900/50 backdrop-blur-sm"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start gap-4">
          <span
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
              tone === "danger"
                ? "bg-red-50 text-red-600"
                : "bg-orange-50 text-orange-500"
            }`}
          >
            <Icon name={tone === "danger" ? "alert" : "info"} size={22} />
          </span>
          <div className="min-w-0">
            <h2
              id="confirm-dialog-title"
              className="text-lg font-bold text-slate-800"
            >
              {title}
            </h2>
            {description && (
              <p className="mt-2 text-sm leading-6 text-slate-500">
                {description}
              </p>
            )}
          </div>
        </div>

        {requireInput && (
          <label className="mt-5 block text-sm font-semibold text-slate-700">
            {inputLabel}
            <textarea
              value={inputValue}
              onChange={(event) => setInputValue(event.target.value)}
              placeholder={inputPlaceholder}
              rows={3}
              className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
            />
          </label>
        )}

        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className={buttonClasses("secondary", "md")}
          >
            {cancelLabel}
          </button>
          <button
            ref={confirmRef}
            type="button"
            disabled={loading || (requireInput && !inputValue.trim())}
            onClick={() => onConfirm?.(inputValue.trim())}
            className={confirmTone}
          >
            {loading ? "Please wait..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function formatCurrency(value, currency = "৳") {
  const number = Number(value || 0);
  return `${currency}${Number.isFinite(number) ? number.toLocaleString() : "0"}`;
}

export function formatDate(value, options) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleDateString(
    "en-US",
    options || { month: "short", day: "numeric", year: "numeric" }
  );
}

export function formatDateTime(value) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function shortId(value) {
  return String(value || "").slice(-8).toUpperCase();
}
