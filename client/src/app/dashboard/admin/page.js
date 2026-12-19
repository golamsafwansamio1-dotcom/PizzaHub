"use client";

import Link from "next/link";

import DashboardShell, {
  DashboardSection,
} from "@/components/dashboards/DashboardShell";
import Icon from "@/components/Icons";
import ProfileCard from "@/components/ProfileCard";
import RoleGuard from "@/components/RoleGuard";
import AdminMenuModeration from "@/components/dashboards/AdminMenuModeration";
import AdminOrders from "@/components/dashboards/AdminOrders";
import {
  AdminTransactionsTable,
  AdminUsersTable,
  AdminVendorsTable,
} from "@/components/dashboards/AdminManagement";
import {
  Alert,
  Card,
  formatCurrency,
  formatDateTime,
  MiniBarChart,
  SectionHeading,
  shortId,
  StatCard,
  StatusBadge,
  StatusDonut,
} from "@/components/ui/DashboardUI";
import { useAdminWorkspace } from "@/hooks/useDashboardData";
import {
  countByStatus,
  dailySeries,
  grossOrderValue,
  orderValue,
  recentOrders,
} from "@/lib/dashboardData";
import { ROLE_ADMIN } from "@/lib/roles";

function AdminSettingsPanel() {
  return (
    <Card className="p-6 sm:p-7">
      <SectionHeading
        eyebrow="Admin settings"
        title="Access & security"
        description="Administrative permissions are enforced by the server for every management endpoint."
        icon="settings"
      />

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Role source
          </p>
          <p className="mt-2 text-sm font-semibold text-slate-800">
            MongoDB user record
          </p>
          <p className="mt-2 text-xs leading-5 text-slate-500">
            Frontend-submitted roles are never trusted by protected APIs.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Session provider
          </p>
          <p className="mt-2 text-sm font-semibold text-slate-800">Better Auth</p>
          <p className="mt-2 text-xs leading-5 text-slate-500">
            Google OAuth and email/password accounts share the same role checks.
          </p>
        </div>
      </div>

      <Alert tone="info" className="mt-5">
        Use Manage Users to promote or demote accounts. The change is written to
        the database and picked up by the middleware on the next request.
      </Alert>
    </Card>
  );
}

function AdminDashboardContent() {
  const {
    stats,
    orders,
    transactions,
    pendingMenu,
    users,
    vendors,
    loading,
    errors,
    refresh,
  } = useAdminWorkspace();

  const statusCounts = countByStatus(orders);
  const revenueSeries = dailySeries(orders, 7, orderValue);
  const countSeries = dailySeries(orders, 7, () => 1);
  const latestOrders = recentOrders(orders, 5);
  const latestTransactions = [...transactions]
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
    .slice(0, 5);
  const failedSections = Object.values(errors).filter(Boolean).length;

  return (
    <DashboardShell
      role={ROLE_ADMIN}
      actions={
        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-orange-300 hover:text-orange-600 disabled:opacity-60"
        >
          <Icon name="refresh" size={16} />
          Refresh data
        </button>
      }
    >
      <DashboardSection
        id="overview"
        title="Overview"
        description="Live platform numbers and the latest marketplace activity."
        icon="dashboard"
      >
        {failedSections > 0 && (
          <Alert tone="warning" title="Some admin data is unavailable">
            {failedSections} endpoint(s) could not be reached. The remaining
            cards still show real data from successful requests.
          </Alert>
        )}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total users"
            value={loading ? undefined : stats?.users ?? users.length}
            hint={`${stats?.customers ?? "—"} customers · ${stats?.admins ?? "—"} admins`}
            icon="users"
            loading={loading}
          />
          <StatCard
            label="Vendors"
            value={loading ? undefined : stats?.vendors ?? vendors.length}
            hint="Seller accounts on the platform"
            icon="store"
            tone="green"
            loading={loading}
          />
          <StatCard
            label="Total orders"
            value={loading ? undefined : stats?.orders ?? orders.length}
            hint={`${statusCounts.pending || 0} pending`}
            icon="bag"
            tone="blue"
            loading={loading}
          />
          <StatCard
            label="Platform revenue"
            value={
              loading
                ? undefined
                : formatCurrency(stats?.revenue ?? grossOrderValue(orders))
            }
            hint="Sum of real order totals"
            icon="wallet"
            tone="amber"
            loading={loading}
          />
        </div>

        <div className="grid gap-5 xl:grid-cols-2">
          <Card className="p-5 sm:p-6">
            <SectionHeading
              eyebrow="Orders"
              title="Revenue trend"
              description="Seven-day view of real order totals."
              icon="chart"
            />
            {loading ? (
              <div className="h-48 animate-pulse rounded-2xl bg-slate-100" />
            ) : (
              <MiniBarChart
                data={revenueSeries}
                valueFormatter={(value) => formatCurrency(value)}
              />
            )}
          </Card>

          <Card className="p-5 sm:p-6">
            <SectionHeading
              eyebrow="Fulfillment"
              title="Order status"
              description="Live distribution across all customer orders."
              icon="activity"
            />
            {loading ? (
              <div className="flex justify-center">
                <div className="h-40 w-40 animate-pulse rounded-full bg-slate-100" />
              </div>
            ) : (
              <StatusDonut counts={statusCounts} total={orders.length} />
            )}
          </Card>
        </div>

        <div className="grid gap-5 xl:grid-cols-2">
          <Card className="p-5 sm:p-6">
            <SectionHeading
              eyebrow="Moderation"
              title="Pending approvals"
              description="Vendor submissions waiting for review."
              icon="shield"
              action={
                <Link
                  href="#approvals"
                  className="text-sm font-semibold text-orange-600 hover:text-orange-700"
                >
                  Review queue
                </Link>
              }
            />
            {loading ? (
              <div className="h-20 animate-pulse rounded-xl bg-slate-100" />
            ) : pendingMenu.length === 0 ? (
              <Alert tone="success" title="All caught up">
                No products are waiting for approval.
              </Alert>
            ) : (
              <div className="space-y-2">
                {pendingMenu.slice(0, 4).map((item) => (
                  <div
                    key={item._id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-800">
                        {item.itemName}
                      </p>
                      <p className="text-xs text-slate-500">{item.category}</p>
                    </div>
                    <StatusBadge status={item.status} />
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5 sm:p-6">
            <SectionHeading
              eyebrow="Recent activity"
              title="Latest orders"
              description="The newest orders across the whole platform."
              icon="clock"
            />
            {loading ? (
              <div className="space-y-3">
                {[0, 1, 2].map((index) => (
                  <div key={index} className="h-10 animate-pulse rounded-lg bg-slate-100" />
                ))}
              </div>
            ) : latestOrders.length === 0 ? (
              <Alert tone="info">No orders have been placed yet.</Alert>
            ) : (
              <div className="space-y-2">
                {latestOrders.map((order) => (
                  <div
                    key={order._id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-800">
                        #{shortId(order._id)}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatDateTime(order.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={order.status} />
                      <span className="text-sm font-bold text-slate-700">
                        {formatCurrency(order.totalPrice ?? 0)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </DashboardSection>

      <DashboardSection
        id="users"
        title="Manage Users"
        description="Review and update account roles."
        icon="users"
      >
        <AdminUsersTable
          users={users}
          loading={loading}
          error={errors.users}
          refresh={refresh}
        />
      </DashboardSection>

      <DashboardSection
        id="vendors"
        title="Manage Vendors"
        description="Vendor accounts and subscription state."
        icon="store"
      >
        <AdminVendorsTable
          vendors={vendors}
          loading={loading}
          error={errors.vendors}
        />
      </DashboardSection>

      <DashboardSection
        id="approvals"
        title="Approve Products"
        description="Moderate vendor menu submissions."
        icon="shield"
      >
        <AdminMenuModeration
          items={pendingMenu}
          loading={loading}
          error={errors.pendingMenu}
          refresh={refresh}
        />
      </DashboardSection>

      <DashboardSection
        id="orders"
        title="Manage Orders"
        description="Update order status across the marketplace."
        icon="bag"
      >
        <AdminOrders
          orders={orders}
          loading={loading}
          error={errors.orders}
          refresh={refresh}
        />
      </DashboardSection>

      <DashboardSection
        id="transactions"
        title="Transactions"
        description="Premium subscription payments recorded by Stripe."
        icon="card"
      >
        <AdminTransactionsTable
          transactions={transactions}
          loading={loading}
          error={errors.transactions}
        />
      </DashboardSection>

      <DashboardSection
        id="analytics"
        title="Analytics"
        description="Charts and counts derived from live platform data."
        icon="chart"
      >
        <div className="grid gap-5 xl:grid-cols-2">
          <Card className="p-5 sm:p-6">
            <SectionHeading
              eyebrow="Order volume"
              title="Orders per day"
              description="Seven-day order counts from the orders collection."
              icon="activity"
            />
            {loading ? (
              <div className="h-48 animate-pulse rounded-2xl bg-slate-100" />
            ) : (
              <MiniBarChart data={countSeries} valueFormatter={(value) => `${value}`} />
            )}
          </Card>

          <Card className="p-5 sm:p-6">
            <SectionHeading
              eyebrow="Revenue"
              title="Daily totals"
              description="Seven-day revenue from real order totals."
              icon="wallet"
            />
            {loading ? (
              <div className="h-48 animate-pulse rounded-2xl bg-slate-100" />
            ) : (
              <MiniBarChart
                data={revenueSeries}
                valueFormatter={(value) => formatCurrency(value)}
              />
            )}
          </Card>
        </div>

        <Card className="p-5 sm:p-6">
          <SectionHeading
            eyebrow="Latest payments"
            title="Recent transactions"
            description="The five newest Stripe subscription records."
            icon="card"
          />
          {loading ? (
            <div className="space-y-3">
              {[0, 1, 2].map((index) => (
                <div key={index} className="h-10 animate-pulse rounded-lg bg-slate-100" />
              ))}
            </div>
          ) : latestTransactions.length === 0 ? (
            <Alert tone="info">No subscription transactions yet.</Alert>
          ) : (
            <div className="table-scroll rounded-xl border border-slate-200">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">ID</th>
                    <th>Vendor</th>
                    <th>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {latestTransactions.map((transaction) => (
                    <tr key={transaction._id}>
                      <td className="break-all px-4 py-3 font-mono text-xs text-slate-600">
                        {String(transaction._id).slice(-10)}
                      </td>
                      <td className="py-3 text-slate-700">
                        {transaction.userEmail || "—"}
                      </td>
                      <td className="py-3 font-semibold text-slate-800">
                        {formatCurrency(Number(transaction.amount || 0) / 100, "$")}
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
      </DashboardSection>

      <DashboardSection
        id="settings"
        title="Admin Settings"
        description="Authentication and role-management information."
        icon="settings"
      >
        <AdminSettingsPanel />
      </DashboardSection>

      <DashboardSection
        title="Administrator profile"
        description="Your account details."
        icon="user"
      >
        <ProfileCard />
      </DashboardSection>
    </DashboardShell>
  );
}

export default function AdminDashboardPage() {
  return (
    <RoleGuard allowedRole={ROLE_ADMIN}>
      <AdminDashboardContent />
    </RoleGuard>
  );
}
