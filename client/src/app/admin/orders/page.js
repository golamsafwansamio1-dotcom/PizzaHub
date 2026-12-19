import RoleGuard from "@/components/RoleGuard";
import AdminOrders from "@/components/dashboards/AdminOrders";
import { ROLE_ADMIN } from "@/lib/roles";

export default function AdminOrdersPage() {
  return (
    <RoleGuard allowedRole={ROLE_ADMIN}>
      <main className="min-h-screen bg-orange-50 px-4 py-10">
        <AdminOrders />
      </main>
    </RoleGuard>
  );
}
