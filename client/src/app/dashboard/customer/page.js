"use client";

import Link from "next/link";

import CustomerOrders from "@/components/dashboards/CustomerOrders";
import DashboardShell, {
  DashboardSection,
} from "@/components/dashboards/DashboardShell";
import Icon from "@/components/Icons";
import ProfileCard from "@/components/ProfileCard";
import RoleGuard from "@/components/RoleGuard";
import {
  Alert,
  buttonClasses,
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
import { useCustomerOrders } from "@/hooks/useDashboardData";
import {
  countByStatus,
  dailySeries,
  grossOrderValue,
  isActiveOrder,
  isCompletedOrder,
  orderValue,
  recentOrders,
} from "@/lib/dashboardData";
import { ROLE_CUSTOMER } from "@/lib/roles";
import { useSession } from "@/lib/auth-client";

function SettingsPanel() {
  const { data: session } = useSession();
  const user = session?.user;

  return (
    <Card className="p-6 sm:p-7">
      <SectionHeading
        eyebrow="Account settings"
        title="Security & session"
        description="Your account is protected by Better Auth. Role and access are read from the database on every protected request."
        icon="settings"
      />

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Email address
          </p>
          <p className="mt-2 break-all text-sm font-semibold text-slate-800">
            {user?.email || "—"}
          </p>
          <p className="mt-3 text-xs leading-5 text-slate-500">
            Managed by your Better Auth account.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Access level
          </p>
          <p className="mt-2 text-sm font-semibold capitalize text-slate-800">
            {user?.role || "customer"}
          </p>
          <p className="mt-3 text-xs leading-5 text-slate-500">
            Stored in MongoDB, never taken from the browser.
          </p>
        </div>
      </div>

      <Alert tone="info" className="mt-5">
        To update your display name, use the profile form above. Passwords and
        connected Google sign-in are handled entirely by Better Auth.
      </Alert>
    </Card>
  );
}

function CustomerDashboardContent() {
  const { data: session } = useSession();
  const { orders, loading, error, refresh } = useCustomerOrders();

  const activeOrders = orders.filter(isActiveOrder);
  const completedOrders = orders.filter(isCompletedOrder);
  const historyOrders = orders.filter(
    (order) => isCompletedOrder(order) || String(order.status).toLowerCase() === "cancelled"
  );
  const totalSpent = grossOrderValue(orders);
  const series = dailySeries(orders, 7, orderValue);
  const statusCounts = countByStatus(orders);
  const latest = recentOrders(orders, 5);
  const userName = String(session?.user?.name || "").trim().split(/\s+/)[0];

  return (
    <DashboardShell
      role={ROLE_CUSTOMER}
      actions={
        <Link href="/" className={buttonClasses("primary", "md")}>
          <Icon name="pizza" size={16} />
          Browse pizza
        </Link>
      }
    >
      <DashboardSection
        id="overview"
        title="Overview"
        description="A real-time snapshot of your orders, spending and delivery progress."
        icon="dashboard"
      >
        {error && !loading ? (
          <Alert tone="error" title="Could not load your order data">
            {error}
          </Alert>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total orders"
            value={loading ? undefined : orders.length}
            hint="All orders placed by your account"
            icon="bag"
            loading={loading}
          />
          <StatCard
            label="In progress"
            value={loading ? undefined : activeOrders.length}
            hint="Pending, preparing or ready"
            icon="truck"
            tone="amber"
            loading={loading}
          />
          <StatCard
            label="Delivered"
            value={loading ? undefined : completedOrders.length}
            hint="Completed successfully"
            icon="checkCircle"
            tone="green"
            loading={loading}
          />
          <StatCard
            label="Total spent"
            value={loading ? undefined : formatCurrency(totalSpent)}
            hint="From your real order totals"
            icon="wallet"
            tone="blue"
            loading={loading}
          />
        </div>

        <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
          <Card className="p-5 sm:p-6">
            <SectionHeading
              eyebrow="Last 7 days"
              title="Spending activity"
              description="Calculated only from orders stored for your account."
              action={
                <button
                  type="button"
                  onClick={refresh}
                  className={buttonClasses("secondary", "sm")}
                >
                  <Icon name="refresh" size={14} />
                  Refresh
                </button>
              }
            />
            {loading ? (
              <div className="h-48 animate-pulse rounded-2xl bg-slate-100" />
            ) : (
              <MiniBarChart
                data={series}
                valueFormatter={(value) => formatCurrency(value)}
              />
            )}
          </Card>

          <Card className="p-5 sm:p-6">
            <SectionHeading
              eyebrow="Status mix"
              title="Order breakdown"
              description="How your orders are distributed."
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

        <Card className="overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-4 sm:px-6">
            <SectionHeading
              eyebrow="Latest activity"
              title="Recent orders"
              description="The five most recent orders on your account."
            />
          </div>

          {loading ? (
            <div className="space-y-3 p-5">
              {[0, 1, 2].map((index) => (
                <div key={index} className="h-14 animate-pulse rounded-xl bg-slate-100" />
              ))}
            </div>
          ) : latest.length === 0 ? (
            <div className="p-5">
              <Alert tone="info">
                No orders yet. Browse the menu and place your first order.
              </Alert>
            </div>
          ) : (
            <div className="table-scroll">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Order</th>
                    <th>Date</th>
                    <th>Items</th>
                    <th>Status</th>
                    <th className="text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {latest.map((order) => (
                    <tr key={order._id} className="transition hover:bg-orange-50/40">
                      <td className="px-5 py-4 font-semibold text-slate-800">
                        #{shortId(order._id)}
                      </td>
                      <td className="py-4 text-slate-500">
                        {formatDateTime(order.createdAt)}
                      </td>
                      <td className="py-4 text-slate-600">
                        {order.items?.length || 0} item(s)
                      </td>
                      <td className="py-4">
                        <StatusBadge status={order.status} />
                      </td>
                      <td className="py-4 pr-5 text-right font-bold text-slate-800">
                        {formatCurrency(order.totalAmount ?? order.totalPrice ?? 0)}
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
        id="orders"
        title="My Orders"
        description="View your complete order history and cancel orders that are still pending."
        icon="bag"
      >
        <CustomerOrders
          orders={orders}
          loading={loading}
          error={error}
          refresh={refresh}
          title="All orders"
          description="Every order placed with your account."
        />
      </DashboardSection>

      <DashboardSection
        id="history"
        title="Order History"
        description="Delivered and cancelled orders, kept private to your account."
        icon="receipt"
      >
        <CustomerOrders
          orders={historyOrders}
          loading={loading}
          error={error}
          refresh={refresh}
          title="Past orders"
          description="Completed and cancelled orders."
          icon="receipt"
          emptyTitle="No past orders yet"
          emptyDescription="Orders you complete or cancel will be archived here."
        />
      </DashboardSection>

      <DashboardSection
        id="track"
        title="Track Orders"
        description="Follow active pizzas from the kitchen to your doorstep."
        icon="truck"
      >
        <CustomerOrders
          orders={activeOrders}
          loading={loading}
          error={error}
          refresh={refresh}
          title="Active orders"
          description="Live progress for orders that are not finished yet."
          icon="truck"
          emptyTitle="Nothing to track right now"
          emptyDescription="When a new order is pending, preparing or ready, it will show up here."
        />
      </DashboardSection>

      <DashboardSection
        id="profile"
        title="My Profile"
        description="Update the display name associated with your Better Auth account."
        icon="user"
      >
        <ProfileCard />
      </DashboardSection>

      <DashboardSection
        id="settings"
        title="Account Settings"
        description="Review authentication and role information for your account."
        icon="settings"
      >
        <SettingsPanel />
      </DashboardSection>

      {userName ? (
        <p className="sr-only">Signed in as {userName}</p>
      ) : null}
    </DashboardShell>
  );
}

export default function CustomerDashboardPage() {
  return (
    <RoleGuard allowedRole={ROLE_CUSTOMER}>
      <CustomerDashboardContent />
    </RoleGuard>
  );
}
