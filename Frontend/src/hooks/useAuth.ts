import { authApi } from "@/features/auth/api/auth.api";
import { useAuthContext } from "@/features/auth/context/AuthContext";
import { hasUserPermission } from "@/app/router/route-access";

/** Auth facade used by guards and feature components. */
export function useAuth() {
  const auth = useAuthContext();
  const hasPermission = (permission: string) =>
    hasUserPermission(auth.user, permission);

  return {
    ...auth,
    isAuthenticated: auth.isAuthenticated && Boolean(auth.accessToken),
    isActive: auth.user?.isActive !== false,
    isMfaComplete: auth.user?.isMfaComplete !== false,
    hasValidToken: Boolean(auth.accessToken),
    checkSession: async () => {
      if (!auth.accessToken) return false;
      try {
        await authApi.profile();
        return true;
      } catch {
        return false;
      }
    },
    hasPermission,
  };
}
