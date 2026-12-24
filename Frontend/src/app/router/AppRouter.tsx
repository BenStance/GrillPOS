// /app/router/AppRouter.tsx
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { Suspense, useEffect, useCallback, memo } from "react";
import { routes, AppRoute, getRouteByPath } from "./routes";
import { ProtectedRoute } from "./ProtectedRoute";
import { PermissionRoute } from "./PermissionRoute";
import { AuthLayout } from "@/app/layouts/AuthLayout";
import { DashboardLayout } from "@/app/layouts/DashboardLayout";
import { POSLayout } from "@/app/layouts/POSLayout";
import { PrintLayout } from "@/app/layouts/PrintLayout";
import { LoadingScreen } from "@/components/common/LoadingScreen";
import { useAuth } from "@/hooks/useAuth";

// ============================================================================
// TYPES
// ============================================================================

interface LayoutWrapperProps {
  children: React.ReactNode;
  layout?: AppRoute["layout"];
}

// ============================================================================
// LAYOUT WRAPPER - Memoized for performance
// ============================================================================

const LayoutWrapper = memo(({ children, layout }: LayoutWrapperProps) => {
  switch (layout) {
    case "auth":
      return <AuthLayout>{children}</AuthLayout>;
    case "dashboard":
      return <DashboardLayout>{children}</DashboardLayout>;
    case "pos":
      return <POSLayout>{children}</POSLayout>;
    case "print":
      return <PrintLayout>{children}</PrintLayout>;
    case "none":
    default:
      return <>{children}</>;
  }
});

LayoutWrapper.displayName = "LayoutWrapper";

// ============================================================================
// ROUTE RENDERER - Memoized for performance
// ============================================================================

interface RouteRendererProps {
  route: AppRoute;
}

const PlatformAdminRoute = ({ children }: { children: React.ReactNode }) => {
  const { user } = useAuth();
  return user?.platformRole === "PLATFORM_ADMIN" ? (
    <>{children}</>
  ) : (
    <Navigate to="/403" replace />
  );
};

const BusinessWorkspaceRoute = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const { user, business } = useAuth();
  if (user?.platformRole === "PLATFORM_ADMIN")
    return <Navigate to="/platform" replace />;
  if (!business?.id) return <Navigate to="/403" replace />;
  return <>{children}</>;
};

const RouteRenderer = memo(({ route }: RouteRendererProps) => {
  let element = route.element;

  // Security: Wrap with permission guard if permissions required
  if (
    (route.permissions && route.permissions.length > 0) ||
    route.planFeatures?.length ||
    route.requiresBranch ||
    route.dashboardRole
  ) {
    element = (
      <PermissionRoute
        permissions={route.permissions ?? []}
        planFeatures={route.planFeatures}
        requiresBranch={route.requiresBranch}
        dashboardRole={route.dashboardRole}
        businessRolePath={!route.platformOnly && !route.sharedAuthenticated ? route.path : undefined}
      >
        {element}
      </PermissionRoute>
    );
  }

  if (route.platformOnly) {
    element = <PlatformAdminRoute>{element}</PlatformAdminRoute>;
  }

  const isBusinessWorkspace =
    route.protected &&
    !route.platformOnly &&
    !route.sharedAuthenticated &&
    ["dashboard", "pos", "print"].includes(route.layout ?? "");
  if (isBusinessWorkspace) {
    element = <BusinessWorkspaceRoute>{element}</BusinessWorkspaceRoute>;
  }

  // Authentication remains the outer security guard.
  if (route.protected) {
    element = <ProtectedRoute>{element}</ProtectedRoute>;
  }

  // Wrap with layout
  element = <LayoutWrapper layout={route.layout}>{element}</LayoutWrapper>;

  return <>{element}</>;
});

RouteRenderer.displayName = "RouteRenderer";

// ============================================================================
// PAGE TITLE MANAGER - SEO & UX
// ============================================================================

const PageTitleManager = memo(({ route }: { route: AppRoute }) => {
  useEffect(() => {
    if (route.title) {
      document.title = route.title;
    } else {
      document.title = "GrillPOS - Bar & Grill Management System";
    }
  }, [route.title]);

  // Update meta description for SEO
  useEffect(() => {
    const metaDescription = document.querySelector('meta[name="description"]');
    if (metaDescription) {
      const description = route.title
        ? `${route.title} - GrillPOS Bar & Grill Management System`
        : "GrillPOS - Complete Bar & Grill POS Management System";
      metaDescription.setAttribute("content", description);
    }
  }, [route.title]);

  return null;
});

PageTitleManager.displayName = "PageTitleManager";

// ============================================================================
// MAIN APP ROUTER
// ============================================================================

export const AppRouter = memo(() => {
  const { isLoading: isAuthLoading } = useAuth();
  const location = useLocation();

  // Performance: Track route changes for analytics
  useEffect(() => {
    if (import.meta.env.PROD) {
      // Send page view to analytics
      // Example: gtag('event', 'page_view', { page_path: location.pathname });
    }
  }, [location]);

  // Performance: Prefetch critical routes on hover
  const prefetchRoute = useCallback((path: string) => {
    // Uses React Router's prefetch API or custom implementation
    const link = document.createElement("link");
    link.rel = "prefetch";
    link.href = path;
    document.head.appendChild(link);
  }, []);

  if (isAuthLoading) {
    return <LoadingScreen fullScreen text="Securing your session..." />;
  }

  return (
    <Suspense
      fallback={<LoadingScreen fullScreen text="Loading your workspace..." />}
    >
      <Routes>
        {routes.map((route) => (
          <Route
            key={route.path}
            path={route.path}
            element={
              <>
                <PageTitleManager route={route} />
                <RouteRenderer route={route} />
              </>
            }
          />
        ))}
        {/* Redirect to home if no route matches */}
        <Route
          path="*"
          element={
            <>
              <PageTitleManager
                route={
                  { path: "*", title: "Page Not Found - GrillPOS" } as AppRoute
                }
              />
              <Navigate to="/404" replace />
            </>
          }
        />
      </Routes>
    </Suspense>
  );
});

AppRouter.displayName = "AppRouter";

// ============================================================================
// EXPORT HOOKS FOR ROUTE ACCESS
// ============================================================================

export const useRouteTitle = () => {
  const location = useLocation();
  const route = getRouteByPath(location.pathname);
  return route?.title || "GrillPOS - Bar & Grill Management System";
};

export const useCurrentRoute = () => {
  const location = useLocation();
  return getRouteByPath(location.pathname);
};

export const useBreadcrumbs = () => {
  const location = useLocation();
  const parts = location.pathname.split("/").filter(Boolean);
  const breadcrumbs: Array<{ title: string; path: string }> = [];
  let path = "";

  for (const part of parts) {
    path += `/${part}`;
    const route = getRouteByPath(path);
    if (route && route.showBreadcrumbs !== false) {
      breadcrumbs.push({
        title: route.title || part,
        path: path,
      });
    }
  }

  return breadcrumbs;
};

export default AppRouter;
