import { useCallback } from "react";
import { useAuth } from "./useAuth";

export function usePermissions() {
  const { user, isLoading, hasPermission } = useAuth();
  const getCurrentUserPermissions = useCallback(
    () => user?.permissions ?? [],
    [user?.permissions],
  );
  return {
    isLoading,
    hasPermission,
    hasAllPermissions: (permissions: string[]) =>
      permissions.every(hasPermission),
    hasAnyPermission: (permissions: string[]) =>
      permissions.some(hasPermission),
    checkPermissions: (permissions: string[]) =>
      permissions.every(hasPermission),
    getCurrentUserPermissions,
    logUnauthorizedAccess: (_details: unknown) => undefined,
  };
}
