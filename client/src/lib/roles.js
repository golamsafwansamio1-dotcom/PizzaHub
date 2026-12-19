export const ROLE_CUSTOMER = "customer";
export const ROLE_VENDOR = "vendor";
export const ROLE_ADMIN = "admin";

export const DASHBOARD_PATHS = {
  [ROLE_CUSTOMER]: "/dashboard/customer",
  [ROLE_VENDOR]: "/dashboard/vendor",
  [ROLE_ADMIN]: "/dashboard/admin",
};

export const ROLE_LABELS = {
  [ROLE_CUSTOMER]: "Customer",
  [ROLE_VENDOR]: "Vendor",
  [ROLE_ADMIN]: "Admin",
};

// The role comes from the Better Auth session (backed by MongoDB).
export function getDashboardPath(role) {
  return DASHBOARD_PATHS[role] || DASHBOARD_PATHS[ROLE_CUSTOMER];
}

export function getRoleLabel(role) {
  return ROLE_LABELS[role] || "Customer";
}

export function isAllowedRole(role, allowedRoles) {
  return allowedRoles.includes(role);
}
