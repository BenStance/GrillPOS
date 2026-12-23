// /components/common/StatusBadge.tsx
import React, { forwardRef, HTMLAttributes } from 'react';
import { cn } from '@/utils/cn';

export type StatusType = 'success' | 'warning' | 'error' | 'info' | 'neutral' | 'primary' | 'pending' | 'completed' | 'cancelled';

interface StatusBadgeProps extends HTMLAttributes<HTMLSpanElement> {
  status: StatusType;
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  showDot?: boolean;
  dotOnly?: boolean;
}

const statusConfig: Record<StatusType, { bg: string; text: string; dot: string }> = {
  success: {
    bg: 'bg-success-light',
    text: 'text-success',
    dot: 'bg-success',
  },
  warning: {
    bg: 'bg-warning-light',
    text: 'text-warning',
    dot: 'bg-warning',
  },
  error: {
    bg: 'bg-destructive-light',
    text: 'text-destructive',
    dot: 'bg-destructive',
  },
  info: {
    bg: 'bg-information-light',
    text: 'text-information',
    dot: 'bg-information',
  },
  neutral: {
    bg: 'bg-muted-background',
    text: 'text-muted-foreground',
    dot: 'bg-muted',
  },
  primary: {
    bg: 'bg-primary/10',
    text: 'text-primary',
    dot: 'bg-primary',
  },
  pending: {
    bg: 'bg-warning-light',
    text: 'text-warning',
    dot: 'bg-warning',
  },
  completed: {
    bg: 'bg-success-light',
    text: 'text-success',
    dot: 'bg-success',
  },
  cancelled: {
    bg: 'bg-destructive-light',
    text: 'text-destructive',
    dot: 'bg-destructive',
  },
};

const sizeClasses = {
  sm: 'px-2 py-0.5 text-xs',
  md: 'px-2.5 py-1 text-sm',
  lg: 'px-3 py-1.5 text-base',
};

const dotSizeClasses = {
  sm: 'w-1.5 h-1.5',
  md: 'w-2 h-2',
  lg: 'w-2.5 h-2.5',
};

export const StatusBadge = forwardRef<HTMLSpanElement, StatusBadgeProps>(({
  className,
  status,
  label,
  size = 'md',
  showDot = true,
  dotOnly = false,
  ...props
}, ref) => {
  const config = statusConfig[status] || statusConfig.neutral;

  if (dotOnly) {
    return (
      <span
        ref={ref}
        className={cn(
          'inline-block rounded-full',
          config.dot,
          dotSizeClasses[size],
          className
        )}
        {...props}
      />
    );
  }

  return (
    <span
      ref={ref}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full font-medium',
        config.bg,
        config.text,
        sizeClasses[size],
        className
      )}
      {...props}
    >
      {showDot && (
        <span
          className={cn(
            'rounded-full',
            config.dot,
            dotSizeClasses[size]
          )}
        />
      )}
      {label || status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
});

StatusBadge.displayName = 'StatusBadge';