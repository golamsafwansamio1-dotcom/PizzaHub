export default function StatCard({ label, value, tone = "orange" }) {
  const tones = {
    orange: "text-orange-600",
    green: "text-green-600",
    yellow: "text-yellow-600",
    red: "text-red-600",
    gray: "text-gray-900",
  };

  return (
    <div className="rounded-2xl bg-white p-6 shadow">
      <p className="text-sm font-medium text-gray-500">{label}</p>
      <p
        className={`mt-2 text-3xl font-extrabold ${
          tones[tone] || tones.orange
        }`}
      >
        {value}
      </p>
    </div>
  );
}
