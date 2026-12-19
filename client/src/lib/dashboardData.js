// Pure derivation helpers. Every number shown by a dashboard is computed from
// data returned by the existing API - no placeholder or demo statistics.

function normalizeOrders(orders, functionName) {
  // Missing data is genuinely empty data. Anything else that is not an array
  // is a shape bug and must surface loudly instead of being hidden.
  if (orders == null) {
    return [];
  }

  if (!Array.isArray(orders)) {
    throw new TypeError(
      `${functionName} expects an array of orders, but received ${Array.isArray(orders) ? "array" : typeof orders}.`
    );
  }

  return orders;
}

export function sumNumbers(values) {
  return values.reduce((total, value) => {
    const number = Number(value);
    return total + (Number.isFinite(number) ? number : 0);
  }, 0);
}

export function countByStatus(items = [], key = "status") {
  const source = normalizeOrders(items, "countByStatus");

  return source.reduce((counts, item) => {
    const status = String(item?.[key] || "pending").toLowerCase();
    counts[status] = (counts[status] || 0) + 1;
    return counts;
  }, {});
}

export function vendorRevenue(orders = []) {
  const source = normalizeOrders(orders, "vendorRevenue");

  return sumNumbers(
    source.flatMap((order) =>
      (order?.items || [])
        .filter((item) => {
          const itemStatus = String(item.status || "pending").toLowerCase();
          const orderStatus = String(order.status || "pending").toLowerCase();
          return itemStatus !== "cancelled" && orderStatus !== "cancelled";
        })
        .map(
          (item) =>
            item.subtotal ??
            Number(item.price || 0) * Number(item.quantity || 0)
        )
    )
  );
}

// Value of one order. This is the correct callback shape for dailySeries().
export function orderValue(order) {
  const value = Number(order?.totalPrice ?? order?.totalAmount ?? 0);
  return Number.isFinite(value) ? value : 0;
}

// Total value of an order array. Do not pass this directly to dailySeries();
// dailySeries already supplies one order at a time to its callback.
export function grossOrderValue(orders = []) {
  const source = normalizeOrders(orders, "grossOrderValue");
  return sumNumbers(source.map(orderValue));
}

export function dailySeries(orders = [], days = 7, amountForOrder) {
  const source = normalizeOrders(orders, "dailySeries");

  if (!Number.isInteger(days) || days < 1) {
    throw new TypeError("dailySeries expects days to be a positive integer.");
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const buckets = Array.from({ length: days }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - (days - 1 - index));

    return {
      key: date.toISOString().slice(0, 10),
      label: date.toLocaleDateString("en-US", { weekday: "short" }),
      value: 0,
      count: 0,
    };
  });

  const byKey = new Map(buckets.map((bucket) => [bucket.key, bucket]));

  source.forEach((order) => {
    if (!order?.createdAt) {
      return;
    }

    const date = new Date(order.createdAt);

    if (Number.isNaN(date.getTime())) {
      return;
    }

    const key = new Date(date.getFullYear(), date.getMonth(), date.getDate())
      .toISOString()
      .slice(0, 10);
    const bucket = byKey.get(key);

    if (!bucket) {
      return;
    }

    bucket.value += Number(amountForOrder?.(order) ?? 0);
    bucket.count += 1;
  });

  return buckets.map(({ key, ...bucket }) => bucket);
}

export function recentOrders(orders = [], limit = 5) {
  const source = normalizeOrders(orders, "recentOrders");

  return [...source]
    .sort((a, b) => {
      const first = new Date(a?.createdAt || 0).getTime();
      const second = new Date(b?.createdAt || 0).getTime();
      return second - first;
    })
    .slice(0, limit);
}

export function isCompletedOrder(order) {
  const status = String(order?.status || "").toLowerCase();
  return status === "delivered" || status === "completed";
}

export function isActiveOrder(order) {
  const status = String(order?.status || "").toLowerCase();
  return status === "pending" || status === "preparing" || status === "ready";
}
