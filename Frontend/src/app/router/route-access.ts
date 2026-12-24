import type { AppRoute, BusinessDashboardRole } from "./routes";
import type { SessionUser } from "@/stores/auth.store";
import { matchPath } from "react-router-dom";

const DASHBOARD_PATHS: Record<BusinessDashboardRole, string> = {
  OWNER: "/dashboard/owner",
  MANAGER: "/dashboard/manager",
  CASHIER: "/dashboard/cashier",
  WAITER: "/dashboard/waiter",
  BARTENDER: "/dashboard/bartender",
  STOREKEEPER: "/dashboard/storekeeper",
  KITCHEN_STAFF: "/dashboard/kitchen",
  ACCOUNTANT: "/dashboard/accountant",
};

const NORMAL_ROLES = Object.keys(DASHBOARD_PATHS) as BusinessDashboardRole[];

// Permission grants needed by the POS API do not automatically imply that a
// staff member needs the associated administration workspace.
const WORKSPACES: Partial<Record<BusinessDashboardRole, string[]>> = {
  CASHIER: ["/pos", "/shifts"],
  WAITER: ["/pos"],
  BARTENDER: ["/fulfilment/bar", "/fulfilment/tickets", "/beverage-control", "/inventory/stock-balance", "/inventory", "/losses"],
  KITCHEN_STAFF: ["/fulfilment/kitchen", "/fulfilment/tickets", "/menu/recipes", "/inventory/stock-balance", "/inventory", "/losses"],
  STOREKEEPER: ["/inventory", "/purchasing", "/suppliers", "/products", "/stock-locations", "/inventory-variance", "/losses"],
  ACCOUNTANT: ["/expenses", "/accounts-payable", "/reconciliation", "/accounting", "/reports", "/suppliers", "/purchasing/supplier-invoices", "/audit-logs"],
};

export function canAccessBusinessRolePath(user: SessionUser | null, path: string): boolean {
  if (!user) return false;
  if (user.platformRole === "PLATFORM_ADMIN" || user.isBusinessOwner) return true;
  if (["/dashboard", "/notifications", "/profile"].some(prefix => path === prefix || path.startsWith(`${prefix}/`))) return true;
  const roles = [...new Set([user.roleCode, normalizedRole(user.role), ...(user.roles ?? []).map(normalizedRole)].filter(Boolean))] as string[];
  // A custom role is governed by its actual permission grants. Multiple
  // standard roles may use the combined workspaces of those roles.
  if (roles.some(role => !NORMAL_ROLES.includes(role as BusinessDashboardRole))) return true;
  if (roles.includes("MANAGER")) return !["/business/subscription", "/business/plans"].includes(path);
  return roles.some(role => {
    const allowed = WORKSPACES[role as BusinessDashboardRole] ?? [];
    if ((role === "BARTENDER" || role === "KITCHEN_STAFF") && path.startsWith("/inventory/")) return path === "/inventory/stock-balance";
    return allowed.some(prefix => path === prefix || path.startsWith(`${prefix}/`));
  });
}

function normalizedRole(value?: string | { code?: string; name?: string }) {
  const raw = typeof value === "string" ? value : value?.code ?? value?.name;
  return raw?.trim().toUpperCase().replace(/[\s-]+/g, "_");
}

export function getBusinessDashboardRole(
  user: SessionUser | null,
): BusinessDashboardRole | null {
  if (!user || user.platformRole === "PLATFORM_ADMIN") return null;
  if (user.isBusinessOwner) return "OWNER";

  const candidates = [
    user.roleCode,
    normalizedRole(user.role),
    ...(user.roles ?? []).map(normalizedRole),
  ];
  return (
    candidates.find((candidate): candidate is BusinessDashboardRole =>
      NORMAL_ROLES.includes(candidate as BusinessDashboardRole),
    ) ?? null
  );
}

export function getDashboardPath(user: SessionUser | null): string {
  if (user?.platformRole === "PLATFORM_ADMIN") return "/platform";
  const role = getBusinessDashboardRole(user);
  return role ? DASHBOARD_PATHS[role] : "/dashboard";
}

export function hasUserPermission(
  user: SessionUser | null,
  permission: string,
): boolean {
  if (!user) return false;
  if (user.platformRole === "PLATFORM_ADMIN") {
    if (!permission.startsWith("platform.")) return false;
  } else if (user.isBusinessOwner) {
    return true;
  }

  const permissions = user.permissions ?? [];
  if (permissions.includes(permission) || permissions.includes("*")) return true;
  const [module] = permission.split(".");
  return permissions.includes(`${module}.*`);
}

export function hasPlanFeatures(
  user: SessionUser | null,
  requiredFeatures: string[] = [],
): boolean {
  if (requiredFeatures.length === 0) return true;
  const features = user?.subscription?.plan?.features;
  if (!features) return false;
  return requiredFeatures.every((feature) => features[feature] === true);
}

export function hasSelectedBranchAccess(
  user: SessionUser | null,
  branchId: string | null | undefined,
): boolean {
  if (!branchId) return false;
  return (user?.branches ?? []).some((branch) => branch.id === branchId);
}

export function canAccessRoute(
  route: AppRoute,
  user: SessionUser | null,
  branchId: string | null | undefined,
): boolean {
  if (route.platformOnly) return user?.platformRole === "PLATFORM_ADMIN";
  if (user?.platformRole === "PLATFORM_ADMIN" && !route.sharedAuthenticated)
    return false;
  if (route.protected && !route.sharedAuthenticated && route.path && !canAccessBusinessRolePath(user, route.path)) return false;
  if (
    route.permissions?.length &&
    !route.permissions.every((permission) => hasUserPermission(user, permission))
  )
    return false;
  if (!hasPlanFeatures(user, route.planFeatures)) return false;
  if (route.requiresBranch && !hasSelectedBranchAccess(user, branchId))
    return false;
  if (
    route.dashboardRole &&
    getBusinessDashboardRole(user) !== route.dashboardRole
  )
    return false;
  return true;
}

export function getLoginDestination(user: SessionUser | null, branchId: string | null | undefined, requested: string, routes: AppRoute[]) {
  const pathname = requested.split(/[?#]/)[0];
  const destination = routes.find(route => route.path && route.path !== "*" && matchPath({ path: route.path, end: true }, pathname));
  if (pathname !== "/dashboard" && destination?.protected && canAccessRoute(destination, user, branchId)) return requested;
  const dashboard = getDashboardPath(user);
  const dashboardRoute = routes.find(route => route.path === dashboard);
  if (dashboard !== "/dashboard" && dashboardRoute && canAccessRoute(dashboardRoute, user, branchId)) return dashboard;
  return routes.find(route => route.showInSidebar && route.path && canAccessRoute(route, user, branchId))?.path ?? "/403";
}
