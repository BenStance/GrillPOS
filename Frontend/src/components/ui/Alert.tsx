// /components/ui/Alert.tsx
import React, { forwardRef, HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/utils/cn';
import { CheckCircle, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';

export type AlertVariant = 'info' | 'success' | 'warning' | 'error';

interface AlertProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  variant?: AlertVariant;
  title?: ReactNode;
  icon?: ReactNode;
  dismissible?: boolean;
  onDismiss?: () => void;
}

const variantClasses: Record<AlertVariant, string> = {
  info: 'bg-information-light border-information text-information',
  success: 'bg-success-light border-success text-success',
  warning: 'bg-warning-light border-warning text-warning',
  error: 'bg-destructive-light border-destructive text-destructive',
};

const iconMap: Record<AlertVariant, ReactNode> = {
  info: <Info className="w-5 h-5" />,
  success: <CheckCircle className="w-5 h-5" />,
  warning: <AlertTriangle className="w-5 h-5" />,
  error: <AlertCircle className="w-5 h-5" />,
};

export const Alert = forwardRef<HTMLDivElement, AlertProps>(({
  className,
  variant = 'info',
  title,
  icon,
  dismissible = false,
  onDismiss,
  children,
  ...props
}, ref) => {
  return (
    <div
      ref={ref}
      role="alert"
      className={cn(
        'flex items-start gap-3 rounded-lg border p-4',
        variantClasses[variant],
        className
      )}
      {...props}
    >
      <div className="flex-shrink-0 mt-0.5">
        {icon || iconMap[variant]}
      </div>
      <div className="flex-1 min-w-0">
        {title && (
          <h4 className="font-semibold text-sm">{title}</h4>
        )}
        <div className="text-sm">{children}</div>
      </div>
      {dismissible && (
        <button
          onClick={onDismiss}
          className="flex-shrink-0 rounded p-1 hover:bg-white/20 transition-colors"
          aria-label="Dismiss alert"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
});

Alert.displayName = 'Alert';
