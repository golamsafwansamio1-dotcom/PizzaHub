import {
  ROLE_ADMIN,
  ROLE_CUSTOMER,
  ROLE_VENDOR,
  getDashboardPath,
  getRoleLabel,
} from "./roles";

export const DASHBOARD_CONFIG = {
  [ROLE_CUSTOMER]: {
    basePath: "/dashboard/customer",
    eyebrow: "Customer workspace",
    title: "Your pizza, your way",
    description:
      "Track every order, revisit your favorites and manage your account from one calm place.",
    sections: [
      {
        id: "overview",
        label: "Overview",
        icon: "dashboard",
        description: "A quick snapshot of your orders and spending.",
      },
      {
        id: "orders",
        label: "My Orders",
        icon: "bag",
        description: "Everything you have ordered, with live status details.",
      },
      {
        id: "history",
        label: "Order History",
        icon: "receipt",
        description: "Completed and cancelled orders in one place.",
      },
      {
        id: "track",
        label: "Track Orders",
        icon: "truck",
        description: "Follow your in-progress pizzas from kitchen to door.",
      },
      {
        id: "profile",
        label: "My Profile",
        icon: "user",
        description: "The personal information stored on your account.",
      },
      {
        id: "settings",
        label: "Account Settings",
        icon: "settings",
        description: "Session, security and account preferences.",
      },
    ],
  },

  [ROLE_VENDOR]: {
    basePath: "/dashboard/vendor",
    eyebrow: "Vendor studio",
    title: "Run your kitchen",
    description:
      "Manage your menu, fulfill orders and watch your revenue grow in real time.",
    sections: [
      {
        id: "overview",
        label: "Overview",
        icon: "dashboard",
        description: "Your menu, orders and subscription at a glance.",
      },
      {
        id: "products",
        label: "My Products",
        icon: "pizza",
        description: "Everything you have submitted to the PizzaHub menu.",
      },
      {
        id: "add",
        label: "Add New Pizza",
        icon: "plus",
        description: "Create a new item and send it for admin approval.",
      },
      {
        id: "menu",
        label: "Manage Menu",
        icon: "edit",
        description: "Edit, remove and toggle availability of your items.",
      },
      {
        id: "orders",
        label: "Manage Orders",
        icon: "bag",
        description: "Accept, prepare and complete orders for your kitchen.",
      },
      {
        id: "revenue",
        label: "Revenue Analytics",
        icon: "chart",
        description: "Revenue calculated from your real vendor order data.",
      },
      {
        id: "premium",
        label: "Premium Subscription",
        icon: "crown",
        description: "Unlock unlimited active menu items with Stripe.",
      },
      {
        id: "profile",
        label: "Vendor Profile",
        icon: "user",
        description: "Your account details and premium status.",
      },
    ],
  },

  [ROLE_ADMIN]: {
    basePath: "/dashboard/admin",
    eyebrow: "Operations center",
    title: "Platform overview",
    description:
      "Moderate menu submissions, manage users and keep every order moving.",
    sections: [
      {
        id: "overview",
        label: "Overview",
        icon: "dashboard",
        description: "Live platform numbers and the latest activity.",
      },
      {
        id: "users",
        label: "Manage Users",
        icon: "users",
        description: "Review accounts and update roles in MongoDB.",
      },
      {
        id: "vendors",
        label: "Manage Vendors",
        icon: "store",
        description: "See every vendor account and its premium status.",
      },
      {
        id: "approvals",
        label: "Approve Products",
        icon: "shield",
        description: "Review items submitted by vendors.",
      },
      {
        id: "orders",
        label: "Manage Orders",
        icon: "bag",
        description: "Update order status across the whole platform.",
      },
      {
        id: "transactions",
        label: "Transactions",
        icon: "card",
        description: "Vendor premium subscriptions recorded by Stripe.",
      },
      {
        id: "analytics",
        label: "Analytics",
        icon: "chart",
        description: "Charts built from real orders and platform statistics.",
      },
      {
        id: "settings",
        label: "Admin Settings",
        icon: "settings",
        description: "Administrative access and account information.",
      },
    ],
  },
};

export function getDashboardConfig(role) {
  return DASHBOARD_CONFIG[role] || DASHBOARD_CONFIG[ROLE_CUSTOMER];
}

export function getSectionHref(role, sectionId) {
  const config = getDashboardConfig(role);

  if (sectionId === "overview") {
    return config.basePath;
  }

  return `${config.basePath}?section=${encodeURIComponent(sectionId)}`;
}

export function getSectionMeta(role, sectionId) {
  const config = getDashboardConfig(role);
  return (
    config.sections.find((section) => section.id === sectionId) ||
    config.sections[0]
  );
}

export function dashboardPathForRole(role) {
  return getDashboardPath(role);
}

export function dashboardRoleLabel(role) {
  return getRoleLabel(role);
}
