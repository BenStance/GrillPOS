import type { AppRoute, BusinessDashboardRole } from "./routes";
import type { SessionUser } from "@/stores/auth.store";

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
