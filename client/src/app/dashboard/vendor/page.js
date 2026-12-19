"use client";

import { useCallback, useState } from "react";
import Link from "next/link";

import DashboardShell, {
  DashboardSection,
} from "@/components/dashboards/DashboardShell";
import Icon from "@/components/Icons";
import ProfileCard from "@/components/ProfileCard";
import RoleGuard from "@/components/RoleGuard";
import VendorOrders from "@/components/dashboards/VendorOrders";
import {
  PremiumCard,
  VendorMenuList,
  VendorPizzaForm,
} from "@/components/dashboards/VendorMenuManager";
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
} from "@/components/ui/DashboardUI";
import { useVendorWorkspace } from "@/hooks/useDashboardData";
import {
  dailySeries,
  recentOrders,
  vendorRevenue,
} from "@/lib/dashboardData";
import { ROLE_VENDOR } from "@/lib/roles";

function VendorDashboardContent() {
  const { items, orders, premium, loading, errors, refresh } = useVendorWorkspace();
  const [editingItem, setEditingItem] = useState(null);
  const [notice, setNotice] = useState(null);

  const activeItems = items.filter(
    (item) => item.isAvailable !== false && String(item.status).toLowerCase() === "approved"
  );
  const pendingItems = items.filter(
    (item) => String(item.status).toLowerCase() === "pending"
  );
  const revenue = vendorRevenue(orders);
  const series = dailySeries(orders, 7, (order) =>
    vendorRevenue([order])
  );
  const latestOrders = recentOrders(orders, 5);
  const isPremium = premium
    ? premium.isPremium === true
    : undefined;

  const handleEdit = useCallback((item, shouldScroll = true) => {
    setEditingItem(item);

    if (shouldScroll && item) {
      window.requestAnimationFrame(() => {
        document.getElementById("add")?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      });
    }
  }, []);

  const handleNotice = useCallback((next) => setNotice(next), []);

  return (
    <DashboardShell
      role={ROLE_VENDOR}
      actions={
        <button
          type="button"
          onClick={() => handleEdit(null, true)}
          className={buttonClasses("primary", "md")}
        >
          <Icon name="plus" size={16} />
          Add new pizza
        </button>
      }
    >
      <DashboardSection
        id="overview"
        title="Overview"
        description="Your products, kitchen orders and subscription status in one place."
        icon="dashboard"
      >
        {(errors.menu || errors.orders || errors.premium) && (
          <Alert tone="warning" title="Some data could not be loaded">
            {[errors.menu, errors.orders, errors.premium].filter(Boolean).join(" ")}
          </Alert>
        )}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total products"
            value={loading ? undefined : items.length}
            hint="All items you submitted"
            icon="pizza"
            loading={loading}
          />
          <StatCard
            label="Active products"
            value={loading ? undefined : activeItems.length}
            hint="Approved and available"
            icon="checkCircle"
            tone="green"
            loading={loading}
          />
          <StatCard
            label="Vendor orders"
            value={loading ? undefined : orders.length}
            hint="Orders containing your items"
            icon="bag"
            tone="blue"
            loading={loading}
          />
          <StatCard
            label="Revenue"
            value={loading ? undefined : formatCurrency(revenue)}
            hint="From your real order item totals"
            icon="wallet"
            tone="amber"
            loading={loading}
          />
        </div>

        <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
          <Card className="p-5 sm:p-6">
            <SectionHeading
              eyebrow="Last 7 days"
              title="Revenue overview"
              description="Calculated from your vendor items in real orders."
              icon="chart"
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
              eyebrow="Subscription"
              title="Plan status"
              description="Premium unlocks unlimited active items."
              icon="crown"
            />
            {loading ? (
              <div className="h-24 animate-pulse rounded-xl bg-slate-100" />
            ) : (
              <div className="flex h-full min-h-[9rem] flex-col justify-center rounded-2xl border border-slate-200 bg-slate-50/70 p-5 text-center">
                <span
                  className={`mx-auto flex h-12 w-12 items-center justify-center rounded-xl ${
                    isPremium
                      ? "bg-green-100 text-green-600"
                      : "bg-orange-100 text-orange-600"
                  }`}
                >
                  <Icon name={isPremium ? "crown" : "sparkles"} size={23} />
                </span>
                <p className="mt-3 text-lg font-extrabold text-slate-800">
                  {isPremium === undefined
                    ? "Status unavailable"
                    : isPremium
                      ? "Premium active"
                      : "Free plan"}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {isPremium === undefined
                    ? "Refresh after confirming your server connection."
                    : `${pendingItems.length} item(s) awaiting approval`}
                </p>
                <Link
                  href="#premium"
                  className="mt-4 inline-flex items-center justify-center gap-1 text-sm font-semibold text-orange-600 hover:text-orange-700"
                >
                  View subscription
                  <Icon name="arrowRight" size={14} />
                </Link>
              </div>
            )}
          </Card>
        </div>

        <Card className="overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-4 sm:px-6">
            <SectionHeading
              eyebrow="Latest activity"
              title="Recent orders"
              description="The newest orders containing your items."
              icon="clock"
            />
          </div>

          {loading ? (
            <div className="space-y-3 p-5">
              {[0, 1, 2].map((index) => (
                <div key={index} className="h-14 animate-pulse rounded-xl bg-slate-100" />
              ))}
            </div>
          ) : latestOrders.length === 0 ? (
            <div className="p-5">
              <Alert tone="info">No vendor orders have been placed yet.</Alert>
            </div>
          ) : (
            <div className="table-scroll">
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Order</th>
                    <th>Date</th>
                    <th>Customer</th>
                    <th>Status</th>
                    <th className="text-right">Your revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {latestOrders.map((order) => (
                    <tr key={order._id} className="transition hover:bg-orange-50/40">
                      <td className="px-5 py-4 font-semibold text-slate-800">
                        #{shortId(order._id)}
                      </td>
                      <td className="py-4 text-slate-500">
                        {formatDateTime(order.createdAt)}
                      </td>
                      <td className="py-4 text-slate-500">
                        {shortId(order.customerId)}
                      </td>
                      <td className="py-4">
                        <StatusBadge status={order.status} />
                      </td>
                      <td className="py-4 pr-5 text-right font-bold text-slate-800">
                        {formatCurrency(order.vendorTotal ?? vendorRevenue([order]))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </DashboardSection>

      <VendorPizzaForm
        key={editingItem?._id || "new-menu-item"}
        editingItem={editingItem}
        loading={loading}
        onSaved={handleNotice}
        onCancelEdit={() => setEditingItem(null)}
        notice={notice}
      />

      <VendorMenuList
        items={items}
        loading={loading}
        error={errors.menu}
        onEdit={handleEdit}
        refresh={refresh}
        notice={notice}
      />

      <DashboardSection
        id="orders"
        title="Manage Orders"
        description="Accept, prepare and complete orders for your kitchen."
        icon="bag"
      >
        <VendorOrders
          orders={orders}
          loading={loading}
          error={errors.orders}
          refresh={refresh}
        />
      </DashboardSection>

      <DashboardSection
        id="revenue"
        title="Revenue Analytics"
        description="Every figure on this page comes from your actual vendor order items."
        icon="chart"
      >
        <Card className="p-5 sm:p-7">
          <SectionHeading
            eyebrow="Performance"
            title="Daily revenue"
            description="A seven-day view of vendor item totals."
            icon="activity"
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
      </DashboardSection>

      <PremiumCard premium={premium} loading={loading} onUpgraded={refresh} />

      <DashboardSection
        id="profile"
        title="Vendor Profile"
        description="Your account details and authoritative subscription state."
        icon="user"
      >
        <ProfileCard showPremium />
      </DashboardSection>
    </DashboardShell>
  );
}

export default function VendorDashboardPage() {
  return (
    <RoleGuard allowedRole={ROLE_VENDOR}>
      <VendorDashboardContent />
    </RoleGuard>
  );
}
