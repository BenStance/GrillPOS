// /components/common/PermissionGuard.tsx
import React, { ReactNode } from 'react';
import { usePermissions } from '@/hooks/usePermissions';
import { useAuth } from '@/hooks/useAuth';
import { Navigate } from 'react-router-dom';
import { LoadingScreen } from './LoadingScreen';
import { ForbiddenPage } from '@/pages/ForbiddenPage';

interface PermissionGuardProps {
  children: ReactNode;
  permissions?: string[];
  requireAll?: boolean;
  fallback?: ReactNode;
  redirectTo?: string;
  showForbidden?: boolean;
  loadingFallback?: ReactNode;
}

export const PermissionGuard: React.FC<PermissionGuardProps> = ({
  children,
  permissions = [],
  requireAll = true,
  fallback,
  redirectTo = '/403',
  showForbidden = true,
  loadingFallback,
}) => {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const { hasAllPermissions, hasAnyPermission, isLoading: permLoading } = usePermissions();

  const isLoading = authLoading || permLoading;

  if (isLoading) {
    return loadingFallback || <LoadingScreen size="sm" />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (permissions.length === 0) {
    return <>{children}</>;
  }

  const hasAccess = requireAll
    ? hasAllPermissions(permissions)
    : hasAnyPermission(permissions);

  if (!hasAccess) {
    if (fallback) {
      return <>{fallback}</>;
    }
    if (showForbidden) {
      return <ForbiddenPage />;
    }
    return <Navigate to={redirectTo} replace />;
  }

  return <>{children}</>;
};

// HOC for permission guarding
export const withPermission = (
  WrappedComponent: React.ComponentType<any>,
  permissions: string[],
  options?: Omit<PermissionGuardProps, 'children' | 'permissions'>
) => {
  return function WithPermission(props: any) {
    return (
      <PermissionGuard permissions={permissions} {...options}>
        <WrappedComponent {...props} />
      </PermissionGuard>
    );
  };
};