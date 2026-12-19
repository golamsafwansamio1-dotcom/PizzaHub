"use client";

import { useEffect, useState } from "react";

import Icon from "@/components/Icons";
import {
  Alert,
  buttonClasses,
  Card,
  SectionHeading,
  StatusBadge,
} from "@/components/ui/DashboardUI";
import { apiRequest } from "@/lib/api";
import { updateUser, useSession } from "@/lib/auth-client";
import { getRoleLabel } from "@/lib/roles";

export default function ProfileCard({ showPremium = false }) {
  const { data: session } = useSession();
  const user = session?.user;

  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [premium, setPremium] = useState(null);

  useEffect(() => {
    queueMicrotask(() => setName(user?.name || ""));
  }, [user?.name]);

  useEffect(() => {
    if (!showPremium || user?.role !== "vendor") {
      return;
    }

    apiRequest("/api/stripe/subscription-status")
      .then(({ response, data }) => {
        if (response.ok && data?.success) {
          setPremium(data);
        }
      })
      .catch(() => {});
  }, [showPremium, user?.role]);

  const handleSave = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!name.trim()) {
      setError("Name cannot be empty.");
      return;
    }

    try {
      setSaving(true);

      const result = await updateUser({ name: name.trim() });

      if (result?.error) {
        throw new Error(result.error.message || "Unable to update profile.");
      }

      setMessage("Profile updated successfully.");
    } catch (err) {
      setError(err.message || "Unable to update profile.");
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return null;
  }

  // MongoDB-backed Stripe status is authoritative; the session value is not
  // used here because it can lag behind a newly confirmed payment.
  const premiumActive = premium ? premium.isPremium === true : null;

  return (
    <Card className="p-5 sm:p-7">
      <SectionHeading
        eyebrow="Account"
        title="My profile"
        description="Your display name is stored with your Better Auth account."
        icon="user"
        action={<StatusBadge status={user.role} label={getRoleLabel(user.role)} />}
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <div className="space-y-4">
          <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-400 to-orange-600 text-lg font-extrabold text-white">
              {String(user.name || user.email || "?")
                .slice(0, 2)
                .toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate text-base font-bold text-slate-800">
                {user.name || "PizzaHub user"}
              </p>
              <p className="truncate text-sm text-slate-500">{user.email}</p>
            </div>
          </div>

          <dl className="space-y-3 text-sm">
            <div className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 px-4 py-3">
              <dt className="flex items-center gap-2 text-slate-500">
                <Icon name="shield" size={15} />
                Role
              </dt>
              <dd className="font-semibold capitalize text-slate-800">
                {getRoleLabel(user.role)}
              </dd>
            </div>

            <div className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 px-4 py-3">
              <dt className="flex items-center gap-2 text-slate-500">
                <Icon name="card" size={15} />
                Account ID
              </dt>
              <dd className="break-all text-right font-mono text-xs text-slate-700">
                {user.id}
              </dd>
            </div>

            {showPremium && user.role === "vendor" && (
              <div className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 px-4 py-3">
                <dt className="flex items-center gap-2 text-slate-500">
                  <Icon name="crown" size={15} />
                  Premium
                </dt>
                <dd>
                  <StatusBadge
                    status={
                      premiumActive === null
                        ? "pending"
                        : premiumActive
                          ? "active"
                          : "unpaid"
                    }
                    label={
                      premiumActive === null
                        ? "Unavailable"
                        : premiumActive
                          ? "Active"
                          : "Not active"
                    }
                  />
                </dd>
              </div>
            )}
          </dl>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <label className="block text-sm font-semibold text-slate-700">
            Display name
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="field mt-2"
              required
            />
          </label>

          <div>
            <button
              type="submit"
              disabled={saving}
              className={buttonClasses("primary", "md")}
            >
              <Icon name="check" size={15} />
              {saving ? "Saving..." : "Save profile"}
            </button>
          </div>

          {message && <Alert tone="success">{message}</Alert>}
          {error && <Alert tone="error">{error}</Alert>}
        </form>
      </div>
    </Card>
  );
}
