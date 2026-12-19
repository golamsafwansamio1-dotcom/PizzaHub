import RoleGuard from "@/components/RoleGuard";
import VendorOrders from "@/components/dashboards/VendorOrders";
import { ROLE_VENDOR } from "@/lib/roles";

export default function VendorOrdersPage() {
  return (
    <RoleGuard allowedRole={ROLE_VENDOR}>
      <main className="min-h-screen bg-orange-50 px-4 py-10">
        <VendorOrders />
      </main>
    </RoleGuard>
  );
}
