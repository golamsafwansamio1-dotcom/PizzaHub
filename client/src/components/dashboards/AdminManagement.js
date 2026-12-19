"use client";

import { useCallback, useState } from "react";

import Icon from "@/components/Icons";
import {
  Alert,
  buttonClasses,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  formatCurrency,
  formatDate,
  SectionHeading,
  Skeleton,
  StatusBadge,
} from "@/components/ui/DashboardUI";
import { apiFetch } from "@/lib/api";
import { useAdminWorkspace } from "@/hooks/useDashboardData";
import { useSession } from "@/lib/auth-client";

const ROLES = ["customer", "vendor", "admin"];

function useAdminData(provided) {
  const useFallback = Object.values(provided).every((value) => value === undefined);
  const fallback = useAdminWorkspace(useFallback);

  return {
    users: provided.users ?? fallback.users,
    vendors: provided.vendors ?? fallback.vendors,
    transactions: provided.transactions ?? fallback.transactions,
    loading: provided.loading ?? fallback.loading,
    error: provided.error ?? fallback.error ?? "",
    usersError: provided.usersError ?? fallback.errors?.users ?? "",
    vendorsError: provided.vendorsError ?? fallback.errors?.vendors ?? "",
    transactionsError:
      provided.transactionsError ?? fallback.errors?.transactions ?? "",
    refresh: provided.refresh ?? fallback.refresh,
  };
}

export function AdminUsersTable({ users, loading, error, refresh }) {
  const { data: session } = useSession();
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [updatingId, setUpdatingId] = useState("");
  const [pendingChange, setPendingChange] = useState(null);

  const changeRole = useCallback(async () => {
    if (!pendingChange) {
      return;
    }

    try {
      setUpdatingId(pendingChange.user.id);
      setActionError("");
      setMessage("");

      const result = await apiFetch(
        `/api/admin/users/${pendingChange.user.id}/role`,
        {
          method: "PATCH",
          body: JSON.stringify({ role: pendingChange.role }),
        }
      );

      setMessage(result.message || "Role updated in MongoDB.");
      setPendingChange(null);
      await refresh?.();
    } catch (err) {
      setActionError(err.message || "Unable to update role.");
      setPendingChange(null);
    } finally {
      setUpdatingId("");
    }
  }, [pendingChange, refresh]);

  return (
    <Card className="p-5 sm:p-7">
      <SectionHeading
        eyebrow="Accounts"
        title="Manage users"
        description="Roles are read from MongoDB on every request. Changes here update the database, not just the browser session."
        icon="users"
      />

      {message && <Alert tone="success" className="mb-5">{message}</Alert>}
      {actionError && <Alert tone="error" className="mb-5">{actionError}</Alert>}

      {error ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-12 rounded-xl" />
          ))}
        </div>
      ) : users.length === 0 ? (
        <EmptyState icon="users" title="No users found" />
      ) : (
        <div className="table-scroll rounded-xl border border-slate-200">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((user) => {
                const isSelf = String(user.id || user._id) === String(session?.user?.id);

                return (
                  <tr key={user.id || user._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-semibold text-slate-800">
                      {user.name || "—"}
                    </td>
                    <td className="break-all py-3 text-slate-600">{user.email || "—"}</td>
                    <td className="py-3">
                      {isSelf ? (
                        <span className="font-semibold text-orange-600">
                          {user.role} (you)
                        </span>
                      ) : (
                        <select
                          value={user.role || "customer"}
                          onChange={(event) =>
                            setPendingChange({ user, role: event.target.value })
                          }
                          disabled={updatingId === user.id}
                          className="field max-w-[150px] py-1.5"
                        >
                          {ROLES.map((role) => (
                            <option key={role} value={role}>
                              {role}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td className="py-3 text-slate-500">
                      {formatDate(user.createdAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingChange)}
        title="Change account role?"
        description={`${pendingChange?.user?.name || "This user"} will become ${pendingChange?.role || "customer"}. Their active sessions will use the new database role on the next request.`}
        confirmLabel="Change role"
        tone="primary"
        loading={Boolean(updatingId)}
        onCancel={() => setPendingChange(null)}
        onConfirm={changeRole}
      />
    </Card>
  );
}

export function AdminVendorsTable({ vendors, loading, error }) {
  return (
    <Card className="p-5 sm:p-7">
      <SectionHeading
        eyebrow="Sellers"
        title="Manage vendors"
        description="Review vendor accounts and their premium status."
        icon="store"
      />

      {error ? (
        <ErrorState message={error} />
      ) : loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-12 rounded-xl" />
          ))}
        </div>
      ) : vendors.length === 0 ? (
        <EmptyState icon="store" title="No vendors found" />
      ) : (
        <div className="table-scroll rounded-xl border border-slate-200">
          <table className="w-full min-w-[580px] text-left text-sm">
            <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Vendor</th>
                <th>Email</th>
                <th>Premium</th>
                <th>Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {vendors.map((vendor) => (
                <tr key={vendor.id || vendor._id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-semibold text-slate-800">
                    {vendor.name || "—"}
                  </td>
                  <td className="break-all py-3 text-slate-600">{vendor.email}</td>
                  <td className="py-3">
                    <StatusBadge
                      status={vendor.isPremium ? "active" : "unpaid"}
                      label={vendor.isPremium ? "Premium" : "Free"}
                    />
                  </td>
                  <td className="py-3 text-slate-500">
                    {formatDate(vendor.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export function AdminTransactionsTable({ transactions, loading, error }) {
  const total = transactions.reduce(
    (sum, transaction) => sum + Number(transaction.amount || 0),
    0
  );

  return (
    <Card className="p-5 sm:p-7">
      <SectionHeading
        eyebrow="Stripe"
        title="Transactions"
        description="Premium subscription records synced from Stripe."
        icon="card"
        action={
          <span className="rounded-xl bg-orange-50 px-4 py-2 text-sm font-bold text-orange-600 ring-1 ring-orange-100">
            {formatCurrency(total / 100, "$")} recorded
          </span>
        }
      />

      {error ? (
        <ErrorState message={error} />
      ) : loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-12 rounded-xl" />
          ))}
        </div>
      ) : transactions.length === 0 ? (
        <EmptyState icon="card" title="No transactions yet" />
      ) : (
        <div className="table-scroll rounded-xl border border-slate-200">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Subscription</th>
                <th>Vendor</th>
                <th>Plan</th>
                <th>Amount</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {transactions.map((transaction) => (
                <tr key={transaction._id} className="hover:bg-slate-50/70">
                  <td className="break-all px-4 py-3 font-mono text-xs text-slate-600">
                    {String(transaction._id).slice(-10)}
                  </td>
                  <td className="py-3 text-slate-700">
                    {transaction.userEmail || transaction.userName || "—"}
                  </td>
                  <td className="py-3 capitalize text-slate-600">
                    {transaction.plan || "premium"}
                  </td>
                  <td className="py-3 font-semibold text-slate-800">
                    {formatCurrency(Number(transaction.amount || 0) / 100, "$")}{" "}
                    {String(transaction.currency || "usd").toUpperCase()}
                  </td>
                  <td className="py-3">
                    <StatusBadge status={transaction.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export default function AdminManagement() {
  const data = useAdminData({});
  const [tab, setTab] = useState("users");

  return (
    <Card className="p-5 sm:p-7">
      <SectionHeading
        eyebrow="Administration"
        title="Platform management"
        description="Review accounts, vendors and subscription transactions."
        icon="shield"
      />

      <div className="mb-6 flex flex-wrap gap-2">
        {[
          { id: "users", label: "Users", icon: "users" },
          { id: "vendors", label: "Vendors", icon: "store" },
          { id: "transactions", label: "Transactions", icon: "card" },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`${
              tab === item.id
                ? buttonClasses("primary", "sm")
                : buttonClasses("secondary", "sm")
            }`}
          >
            <Icon name={item.icon} size={14} />
            {item.label}
          </button>
        ))}
      </div>

      {tab === "users" && (
        <AdminUsersTable
          users={data.users}
          loading={data.loading}
          error={data.usersError}
          refresh={data.refresh}
        />
      )}
      {tab === "vendors" && (
        <AdminVendorsTable
          vendors={data.vendors}
          loading={data.loading}
          error={data.vendorsError}
        />
      )}
      {tab === "transactions" && (
        <AdminTransactionsTable
          transactions={data.transactions}
          loading={data.loading}
          error={data.transactionsError}
        />
      )}
    </Card>
  );
}
