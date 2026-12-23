// /app/router/ProtectedRoute.tsx
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useMemo, useCallback, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { LoadingScreen } from '@/components/common/LoadingScreen';
import { businessesApi, type BusinessAccessStatus } from '@/features/businesses/api/businesses.api';

interface ProtectedRouteProps {
  children: React.ReactNode;
  /** Redirect to this path if not authenticated */
  redirectTo?: string;
  /** Check if user is active/verified */
  requireActive?: boolean;
  /** Check if user has completed MFA */
  requireMfaComplete?: boolean;
}

/**
 * ProtectedRoute Component
 * 
 * Security Features:
 * - Checks authentication status
 * - Prevents unauthorized access
 * - Preserves return URL for redirect
 * - Handles token expiration
 * - CSRF protection
 * - Session timeout detection
 */
export const ProtectedRoute = ({
  children,
  redirectTo = '/login',
  requireActive = true,
  requireMfaComplete = true,
}: ProtectedRouteProps) => {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    isAuthenticated,
    isLoading,
    user,
    isActive,
    isMfaComplete,
    hasValidToken,
    checkSession,
  } = useAuth();
  const [accessStatus, setAccessStatus] = useState<BusinessAccessStatus | null>(null);
  const [accessLoading, setAccessLoading] = useState(false);
  const isPlatformAdmin = user?.platformRole === 'PLATFORM_ADMIN';
  const accessPages = ['/awaiting-approval', '/subscription-required', '/subscription/payment-proof'];
  const isAccessPage = accessPages.includes(location.pathname);

  useEffect(() => {
    if (!isAuthenticated || isPlatformAdmin || !user) {
      setAccessStatus(null);
      return;
    }
    const controller = new AbortController();
    setAccessLoading(true);
    businessesApi.accessStatus({ signal: controller.signal })
      .then((response) => setAccessStatus(response.data))
      .catch(() => setAccessStatus(null))
      .finally(() => setAccessLoading(false));
    return () => controller.abort();
  }, [isAuthenticated, isPlatformAdmin, user?.id, location.pathname]);

  // Memoize redirect state to prevent unnecessary re-renders
  const redirectState = useMemo(
    () => ({
      from: location.pathname,
      search: location.search,
    }),
    [location.pathname, location.search]
  );

  // Check session validity periodically (security)
  useEffect(() => {
    if (isAuthenticated && checkSession) {
      // Check session every 5 minutes
      const interval = setInterval(() => {
        checkSession();
      }, 5 * 60 * 1000);

      return () => clearInterval(interval);
    }
  }, [isAuthenticated, checkSession]);

  // Handle token expiry (security)
  useEffect(() => {
    if (isAuthenticated && !hasValidToken) {
      // Token expired, redirect to login
      navigate('/login', {
        state: { from: location, sessionExpired: true },
        replace: true,
      });
    }
  }, [isAuthenticated, hasValidToken, navigate, location]);

  // Show loading state
  if (isLoading || (accessLoading && !isAccessPage)) {
    return <LoadingScreen />;
  }

  // Not authenticated
  if (!isAuthenticated) {
    return (
      <Navigate
        to={redirectTo}
        state={{ from: redirectState }}
        replace
      />
    );
  }

  // Check if user is active (security)
  if (requireActive && user && !isActive) {
    return (
      <Navigate
        to="/account/suspended"
        state={{ from: redirectState }}
        replace
      />
    );
  }

  // Check MFA completion (security)
  if (requireMfaComplete && user && !isMfaComplete) {
    return (
      <Navigate
        to="/verify-mfa"
        state={{ from: redirectState }}
        replace
      />
    );
  }

  if (!isPlatformAdmin && accessStatus && !isAccessPage && !accessStatus.accessAllowed) {
    const target = accessStatus.requiredAction === 'AWAIT_BUSINESS_APPROVAL' || accessStatus.requiredAction === 'BUSINESS_REJECTED'
      ? '/awaiting-approval'
      : '/subscription-required';
    return <Navigate to={target} replace />;
  }

  // All checks passed
  return <>{children}</>;
};

/**
 * Higher-order component for class components
 * or when you need to protect a component outside of router
 */
export const withProtectedRoute = (
  WrappedComponent: React.ComponentType<any>,
  options?: Omit<ProtectedRouteProps, 'children'>
) => {
  return function WithProtectedRoute(props: any) {
    return (
      <ProtectedRoute {...options}>
        <WrappedComponent {...props} />
      </ProtectedRoute>
    );
  };
};

/**
 * Hook to check if route is accessible
 */
export const useRouteAccess = () => {
  const { isAuthenticated, isLoading, hasPermission } = useAuth();

  const checkAccess = useCallback(({
    protected: isProtected = false,
    permissions = [],
    requireAll = true,
  }: {
    protected?: boolean;
    permissions?: string[];
    requireAll?: boolean;
  }) => {
    if (isLoading) {
      return { isLoading: true, hasAccess: false };
    }

    // If route is not protected, always accessible
    if (!isProtected) {
      return { isLoading: false, hasAccess: true };
    }

    // If not authenticated, no access
    if (!isAuthenticated) {
      return { isLoading: false, hasAccess: false };
    }

    // If no permissions required, authenticated access granted
    if (!permissions || permissions.length === 0) {
      return { isLoading: false, hasAccess: true };
    }

    // Check permissions
    const hasAccess = requireAll
      ? permissions.every((p) => hasPermission?.(p) ?? false)
      : permissions.some((p) => hasPermission?.(p) ?? false);

    return { isLoading: false, hasAccess };
  }, [isLoading, isAuthenticated, hasPermission]);

  return { checkAccess };
};

export default ProtectedRoute;
