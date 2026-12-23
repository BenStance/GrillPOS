// /components/common/EmptyState.tsx
import React from 'react';
import { cn } from '@/utils/cn';
import { Button } from '@/components/ui/Button';
import { AlertCircle } from 'lucide-react';

interface EmptyStateProps {
  title?: string;
  description?: string;
  icon?: React.ReactNode;
  action?: {
    label: string;
    onClick: () => void;
  };
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title = 'No Data Found',
  description = 'There are no items to display at this time.',
  icon,
  action,
  className,
}) => {
  return (
    <div className={cn(
      'flex flex-col items-center justify-center p-8 text-center',
      className
    )}>
      {icon && (
        <div className="text-muted-foreground mb-4">
          {icon}
        </div>
      )}
      <h3 className="text-lg font-semibold text-foreground">{title}</h3>
      <p className="text-sm text-muted-foreground mt-1 max-w-md">
        {description}
      </p>
      {action && (
        <Button
          variant="primary"
          className="mt-4"
          onClick={action.onClick}
        >
          {action.label}
        </Button>
      )}
    </div>
  );
};

// /components/common/ErrorState.tsx
interface ErrorStateProps {
  title?: string;
  message?: string;
  retry?: () => void;
  error?: Error;
  className?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Something went wrong',
  message = 'An unexpected error occurred. Please try again.',
  retry,
  error,
  className,
}) => {
  return (
    <div className={cn(
      'flex flex-col items-center justify-center p-8 text-center',
      className
    )}>
      <div className="text-destructive mb-4">
        <AlertCircle className="w-12 h-12" />
      </div>
      <h3 className="text-lg font-semibold text-foreground">{title}</h3>
      <p className="text-sm text-muted-foreground mt-1">{message}</p>
      {error && import.meta.env.DEV && (
        <pre className="mt-2 p-2 text-xs bg-surface border border-border rounded text-muted-foreground max-w-md overflow-auto">
          {error.message}
        </pre>
      )}
      {retry && (
        <Button
          variant="primary"
          className="mt-4"
          onClick={retry}
        >
          Try Again
        </Button>
      )}
    </div>
  );
};
