import RoleGuard from "@/components/RoleGuard";
import CustomerOrders from "@/components/dashboards/CustomerOrders";
import { ROLE_CUSTOMER } from "@/lib/roles";

export default function MyOrdersPage() {
  return (
    <RoleGuard allowedRole={ROLE_CUSTOMER}>
      <main className="min-h-screen bg-orange-50 px-4 py-10">
        <CustomerOrders />
      </main>
    </RoleGuard>
  );
}
