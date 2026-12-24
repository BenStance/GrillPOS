// /app/router/PermissionRoute.tsx
import { Navigate } from 'react-router-dom';
import { useMemo, useCallback, useEffect } from 'react';
import { usePermissions } from '@/hooks/usePermissions';
import { useAuth } from '@/hooks/useAuth';
import { LoadingScreen } from '@/components/common/LoadingScreen';
import {
  getBusinessDashboardRole,
  canAccessBusinessRolePath,
  hasPlanFeatures,
  hasSelectedBranchAccess,
} from './route-access';
import type { BusinessDashboardRole } from './routes';

interface PermissionRouteProps {
  children: React.ReactNode;
  /** Required permissions */
  permissions: string[];
  /** Whether user needs all permissions (true) or any (false) */
  requireAll?: boolean;
  /** Redirect to this path if no permissions */
  redirectTo?: string;
  /** Custom fallback component */
  fallback?: React.ReactNode;
  /** Show loading state */
  showLoading?: boolean;
  /** Subscription modules required by this page. */
  planFeatures?: string[];
  /** Whether a valid selected branch is required. */
  requiresBranch?: boolean;
  /** Restricts only a dashboard route to its owning standard role. */
  dashboardRole?: BusinessDashboardRole;
  businessRolePath?: string;
}

/**
 * PermissionRoute Component
 * 
 * Security Features:
 * - Role-based access control (RBAC)
 * - Permission-based authorization
 * - Hierarchical permission checking
 * - Audit logging for unauthorized access attempts
 * - Defense in depth (multiple check layers)
 */
export const PermissionRoute = ({
  children,
  permissions,
  requireAll = true,
  redirectTo = '/403',
  fallback,
  showLoading = true,
  planFeatures = [],
  requiresBranch = false,
  dashboardRole,
  businessRolePath,
}: PermissionRouteProps) => {
  const { user, branch } = useAuth();
  const {
    hasAllPermissions,
    hasAnyPermission,
    isLoading,
    logUnauthorizedAccess,
  } = usePermissions();

  // Memoize permission check to prevent unnecessary re-renders
  const hasAccess = useMemo(() => {
    if (!permissions || permissions.length === 0) {
      return true;
    }

    // Use hierarchical permission checking
    const result = requireAll
      ? hasAllPermissions?.(permissions) ?? false
      : hasAnyPermission?.(permissions) ?? false;

    return result;
  }, [permissions, requireAll, hasAllPermissions, hasAnyPermission]);

  // Log unauthorized access attempts for security auditing
  useEffect(() => {
    if (!isLoading && !hasAccess && logUnauthorizedAccess) {
      logUnauthorizedAccess({
        permissions: permissions,
        requireAll: requireAll,
        timestamp: new Date().toISOString(),
      });
    }
  }, [isLoading, hasAccess, permissions, requireAll, logUnauthorizedAccess]);

  const businessContextLoading =
    user?.platformRole !== 'PLATFORM_ADMIN' &&
    ((planFeatures.length > 0 && user?.subscription === undefined) ||
      (requiresBranch && user?.branches === undefined));
  const hasFeatureAccess = hasPlanFeatures(user, planFeatures);
  const hasBranchAccess =
    !requiresBranch || hasSelectedBranchAccess(user, branch?.id);
  const hasDashboardAccess =
    !dashboardRole || getBusinessDashboardRole(user) === dashboardRole;
  const hasWorkspaceAccess = !businessRolePath || canAccessBusinessRolePath(user, businessRolePath);

  // Show loading state
  if ((isLoading || businessContextLoading) && showLoading) {
    return <LoadingScreen />;
  }

  // No access - show fallback or redirect
  if (!hasAccess || !hasFeatureAccess || !hasBranchAccess || !hasDashboardAccess || !hasWorkspaceAccess) {
    if (fallback) {
      return <>{fallback}</>;
    }
    return <Navigate to={redirectTo} replace />;
  }

  // Access granted
  return <>{children}</>;
};

/**
 * Higher-order component for class components
 */
export const withPermission = (
  WrappedComponent: React.ComponentType<any>,
  permissions: string[],
  options?: Omit<PermissionRouteProps, 'children' | 'permissions'>
) => {
  return function WithPermission(props: any) {
    return (
      <PermissionRoute permissions={permissions} {...options}>
        <WrappedComponent {...props} />
      </PermissionRoute>
    );
  };
};

/**
 * Hook for component-level permission checking
 */
export const usePermissionCheck = () => {
  const { hasAllPermissions, hasAnyPermission, isLoading, getCurrentUserPermissions } =
    usePermissions();

  const checkPermissions = useCallback(({
    permissions = [],
    requireAll = true,
  }: {
    permissions?: string[];
    requireAll?: boolean;
  }): { hasAccess: boolean; isLoading: boolean; missingPermissions?: string[] } => {
    if (isLoading) {
      return { isLoading: true, hasAccess: false };
    }

    if (!permissions || permissions.length === 0) {
      return { isLoading: false, hasAccess: true };
    }

    const userPermissions = getCurrentUserPermissions?.() || [];
    const hasAccess = requireAll
      ? permissions.every((p) => userPermissions.includes(p))
      : permissions.some((p) => userPermissions.includes(p));

    const missingPermissions = requireAll
      ? permissions.filter((p) => !userPermissions.includes(p))
      : undefined;

    return {
      hasAccess,
      isLoading: false,
      missingPermissions,
    };
  }, [isLoading, getCurrentUserPermissions]);

  return { checkPermissions };
};

/**
 * Security: Permission matrix for fine-grained access control
 */
export const PermissionMatrix = {
  hasAccess: (
    userPermissions: string[],
    requiredPermissions: string[],
    mode: 'all' | 'any' = 'all'
  ): boolean => {
    if (!requiredPermissions || requiredPermissions.length === 0) return true;
    if (!userPermissions || userPermissions.length === 0) return false;

    // Check hierarchical permissions (e.g., 'users.manage' implies 'users.view')
    const hasPermission = (permission: string): boolean => {
      // Direct match
      if (userPermissions.includes(permission)) return true;

      // Check for wildcard permissions (e.g., 'users.*' implies 'users.manage')
      const parts = permission.split('.');
      for (let i = 0; i < parts.length; i++) {
        const wildcard = [...parts.slice(0, i), '*'].join('.');
        if (userPermissions.includes(wildcard)) return true;
      }

      return false;
    };

    if (mode === 'all') {
      return requiredPermissions.every(hasPermission);
    } else {
      return requiredPermissions.some(hasPermission);
    }
  },
};

export default PermissionRoute;
