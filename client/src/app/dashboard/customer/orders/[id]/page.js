import CustomerOrderDetails from "@/components/dashboards/CustomerOrderDetails";

// Next.js 16 passes dynamic params as a Promise.
export default async function CustomerOrderDetailsPage({ params }) {
  const { id } = await params;

  return <CustomerOrderDetails orderId={id} />;
}
