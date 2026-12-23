// /app/providers/AppProviders.tsx
import React, { Suspense, lazy } from "react";
import { BrowserRouter } from "react-router-dom";
import { QueryProvider } from "./QueryProvider";
import { ThemeProvider } from "./ThemeProvider";
import { LanguageProvider } from "./LanguageProvider";
import { AuthProvider } from "../../features/auth/context/AuthContext";
import { BranchProvider } from "../../features/branches/context/BranchContext";
import { TenantProvider } from "../../features/businesses/context/TenantContext";
import { NotificationProvider } from "../../features/notifications/context/NotificationContext";
import { ErrorBoundary } from "../../components/common/ErrorBoundary";
import { LoadingScreen } from "../../components/common/LoadingScreen";
import { ToastProvider } from "../../components/ui/Toast";
import { ModalProvider } from "../../components/ui/Modal";

// Lazy load heavy components
const DevTools = lazy(() => import("../../components/dev/DevTools"));

interface AppProvidersProps {
  children: React.ReactNode;
}

// Custom error fallback
const ErrorFallback = ({
  error,
  resetErrorBoundary,
}: {
  error: Error;
  resetErrorBoundary: () => void;
}) => {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
      <div className="max-w-md rounded-lg bg-surface p-8 shadow-lg">
        <h1 className="mb-4 text-2xl font-bold text-text-primary">
          Something went wrong
        </h1>
        <p className="mb-4 text-text-secondary">
          We're sorry, but something unexpected happened. Please try again or
          contact support if the problem persists.
        </p>
        {import.meta.env.DEV && (
          <pre className="mb-4 max-h-48 overflow-auto rounded bg-surface-alt p-4 text-sm text-text-secondary">
            {error.message}
            {error.stack}
          </pre>
        )}
        <button
          onClick={resetErrorBoundary}
          className="rounded bg-primary px-4 py-2 text-white hover:bg-primary-dark"
        >
          Try Again
        </button>
      </div>
    </div>
  );
};

export const AppProviders: React.FC<AppProvidersProps> = ({ children }) => {
  return (
    <ErrorBoundary
      fallback={ErrorFallback}
      onError={(error) => {
        // Log to error tracking service
        console.error("Application Error:", error);
        // You can integrate with Sentry, LogRocket, etc.
        if (import.meta.env.PROD) {
          // Send to error tracking service
          // Example: Sentry.captureException(error);
        }
      }}
    >
      <BrowserRouter>
        <ThemeProvider>
          <LanguageProvider>
            <ToastProvider>
              <ModalProvider>
                <QueryProvider>
                  <AuthProvider>
                    <TenantProvider>
                      <BranchProvider>
                        <NotificationProvider>
                          <Suspense
                            fallback={
                              <LoadingScreen
                                fullScreen
                                text="Preparing GrillQ..."
                              />
                            }
                          >
                            {children}
                            {import.meta.env.DEV && (
                              <Suspense fallback={null}>
                                <DevTools />
                              </Suspense>
                            )}
                          </Suspense>
                        </NotificationProvider>
                      </BranchProvider>
                    </TenantProvider>
                  </AuthProvider>
                </QueryProvider>
              </ModalProvider>
            </ToastProvider>
          </LanguageProvider>
        </ThemeProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
};

// Export all providers for convenience
export * from "./ThemeProvider";
export * from "./LanguageProvider";
export * from "./QueryProvider";
export * from "./AuthProvider";
export * from "./BranchProvider";
export * from "./TenantProvider";
export * from "./NotificationProvider";
