// /app/providers/QueryProvider.tsx
import React, { createContext, useContext, useRef } from 'react';
import {
  QueryClient,
  QueryClientProvider as TanStackQueryClientProvider,
  QueryCache,
  MutationCache,
  QueryClientConfig,
} from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { useToast } from '../../components/ui/Toast';

interface QueryProviderProps {
  children: React.ReactNode;
}

interface QueryContextType {
  queryClient: QueryClient;
  invalidateQueries: (queryKey: string[]) => Promise<void>;
  refetchQueries: (queryKey: string[]) => Promise<void>;
}

const QueryContext = createContext<QueryContextType | undefined>(undefined);

export const useQueryProvider = () => {
  const context = useContext(QueryContext);
  if (!context) {
    throw new Error('useQueryProvider must be used within QueryProvider');
  }
  return context;
};

// Error types for better error handling
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
    public data?: any
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export class ValidationError extends Error {
  constructor(
    public errors: Record<string, string[]>,
    message = 'Validation failed'
  ) {
    super(message);
    this.name = 'ValidationError';
  }
}

// Custom error handler
const handleError = (error: unknown, showToast: (message: string, type: 'error' | 'success' | 'warning' | 'info') => void) => {
  // Don't show errors for cancellations
  if (error instanceof Error && error.name === 'CanceledError') {
    return;
  }

  let message = 'An unexpected error occurred';
  
  if (error instanceof ApiError) {
    switch (error.status) {
      case 401:
        message = 'Your session has expired. Please log in again.';
        break;
      case 403:
        message = 'You don\'t have permission to perform this action.';
        break;
      case 404:
        message = 'The requested resource was not found.';
        break;
      case 422:
        if (error.data?.errors) {
          // Handle validation errors
          const errors = Object.values(error.data.errors).flat().join(', ');
          message = `Validation error: ${errors}`;
        } else {
          message = error.message || 'Validation failed';
        }
        break;
      case 429:
        message = 'Too many requests. Please try again later.';
        break;
      case 500:
        message = 'An internal server error occurred. Please try again later.';
        break;
      default:
        message = error.message || 'An error occurred';
    }
  } else if (error instanceof ValidationError) {
    const errors = Object.values(error.errors).flat().join(', ');
    message = `Validation error: ${errors}`;
  } else if (error instanceof Error) {
    message = error.message;
  }

  showToast(message, 'error');
};

// Query client configuration with performance optimizations
const getQueryClientConfig = (showToast: (message: string, type: 'error' | 'success' | 'warning' | 'info') => void): QueryClientConfig => ({
  defaultOptions: {
    queries: {
      // Cache settings
      staleTime: 1000 * 60 * 5, // 5 minutes
      gcTime: 1000 * 60 * 30, // 30 minutes
      
      // Retry logic
      retry: (failureCount, error) => {
        // Don't retry on 401, 403, 404
        if (error instanceof ApiError) {
          if ([401, 403, 404].includes(error.status)) {
            return false;
          }
        }
        // Don't retry validation errors
        if (error instanceof ValidationError) {
          return false;
        }
        return failureCount < 3;
      },
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
      
      // Performance
      refetchOnWindowFocus: import.meta.env.PROD,
      refetchOnReconnect: true,
      refetchOnMount: true,
      
      // Error handling
      throwOnError: false,
      
      // Prevent waterfall requests
    },
    mutations: {
      retry: 1,
      retryDelay: 1000,
      throwOnError: false,
    },
  },
  
  queryCache: new QueryCache({
    onError: (error, query) => {
      // Only show toast for query errors if they're not being handled elsewhere
      if (!query.meta?.silent) {
        handleError(error, showToast);
      }
    },
  }),
  
  mutationCache: new MutationCache({
    onError: (error, variables, context, mutation) => {
      if (!mutation.meta?.silent) {
        handleError(error, showToast);
      }
    },
    onSuccess: (data, variables, context, mutation) => {
      if (mutation.meta?.successMessage) {
        showToast(mutation.meta.successMessage as string, 'success');
      }
    },
  }),
});

export const QueryProvider: React.FC<QueryProviderProps> = ({ children }) => {
  const { showToast } = useToast();
  const queryClientRef = useRef<QueryClient | null>(null);

  if (!queryClientRef.current) {
    queryClientRef.current = new QueryClient(
      getQueryClientConfig(showToast)
    );
  }

  const queryClient = queryClientRef.current;

  // Utility functions
  const invalidateQueries = React.useCallback(async (queryKey: string[]) => {
    await queryClient.invalidateQueries({ queryKey });
  }, [queryClient]);

  const refetchQueries = React.useCallback(async (queryKey: string[]) => {
    await queryClient.refetchQueries({ queryKey });
  }, [queryClient]);

  const value = React.useMemo(() => ({
    queryClient,
    invalidateQueries,
    refetchQueries,
  }), [queryClient, invalidateQueries, refetchQueries]);

  return (
    <QueryContext.Provider value={value}>
      <TanStackQueryClientProvider client={queryClient}>
        {children}
        {import.meta.env.DEV && (
          <ReactQueryDevtools 
            initialIsOpen={false} 
            position="bottom"
          />
        )}
      </TanStackQueryClientProvider>
    </QueryContext.Provider>
  );
};

// Custom hooks for common operations
export const useInvalidateQueries = () => {
  const { invalidateQueries } = useQueryProvider();
  return invalidateQueries;
};

export const useRefetchQueries = () => {
  const { refetchQueries } = useQueryProvider();
  return refetchQueries;
};

// Helper to create query keys
export const createQueryKeys = (baseKey: string) => ({
  all: [baseKey],
  lists: () => [baseKey, 'list'],
  list: (params: Record<string, any>) => [baseKey, 'list', params],
  details: () => [baseKey, 'detail'],
  detail: (id: string | number) => [baseKey, 'detail', id],
  byBranch: (branchId: string) => [baseKey, 'branch', branchId],
  byTenant: (tenantId: string) => [baseKey, 'tenant', tenantId],
});
