// /components/ui/Toast.tsx
import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/utils/cn';
import { X, CheckCircle, AlertCircle, AlertTriangle, Info } from 'lucide-react';

export type ToastType = 'info' | 'success' | 'warning' | 'error';

interface Toast {
  id: string;
  message: string;
  type: ToastType;
  duration?: number;
  title?: string;
}

interface ToastContextType {
  showToast: (message: string, type?: ToastType, options?: { duration?: number; title?: string }) => void;
  hideToast: (id: string) => void;
  clearAllToasts: () => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    return {
      showToast: (message: string, type: ToastType = 'info') => {
        console.log(`[Toast] ${type}: ${message}`);
      },
      hideToast: () => undefined,
      clearAllToasts: () => undefined,
    };
  }
  return context;
};

interface ToastProviderProps {
  children: React.ReactNode;
  position?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left' | 'top-center' | 'bottom-center';
  maxToasts?: number;
}

const ToastIcon: React.FC<{ type: ToastType }> = ({ type }) => {
  const icons = {
    info: <Info className="w-5 h-5" />,
    success: <CheckCircle className="w-5 h-5" />,
    warning: <AlertTriangle className="w-5 h-5" />,
    error: <AlertCircle className="w-5 h-5" />,
  };
  return icons[type];
};

const ToastItem: React.FC<{ toast: Toast; onClose: (id: string) => void }> = ({ toast, onClose }) => {
  const { id, message, type, duration = 5000, title } = toast;

  useEffect(() => {
    const timer = setTimeout(() => {
      onClose(id);
    }, duration);

    return () => clearTimeout(timer);
  }, [id, duration, onClose]);

  const colors = {
    info: 'bg-information text-information-foreground border-information',
    success: 'bg-success text-success-foreground border-success',
    warning: 'bg-warning text-warning-foreground border-warning',
    error: 'bg-destructive text-destructive-foreground border-destructive',
  };

  const iconColors = {
    info: 'text-information',
    success: 'text-success',
    warning: 'text-warning',
    error: 'text-destructive',
  };

  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-lg border p-4 shadow-lg transition-all duration-300',
        'animate-in slide-in-from-right-5 fade-in',
        colors[type]
      )}
      role="alert"
    >
      <div className={cn('flex-shrink-0 mt-0.5', iconColors[type])}>
        <ToastIcon type={type} />
      </div>
      <div className="flex-1 min-w-0">
        {title && <p className="font-semibold text-sm">{title}</p>}
        <p className="text-sm">{message}</p>
      </div>
      <button
        onClick={() => onClose(id)}
        className="flex-shrink-0 rounded p-1 hover:bg-white/20 transition-colors"
        aria-label="Close notification"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};

export const ToastProvider: React.FC<ToastProviderProps> = ({
  children,
  position = 'top-right',
  maxToasts = 5,
}) => {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = useCallback((
    message: string,
    type: ToastType = 'info',
    options?: { duration?: number; title?: string }
  ) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    setToasts((prev) => {
      const newToasts = [{ id, message, type, ...options }, ...prev];
      return newToasts.slice(0, maxToasts);
    });
  }, [maxToasts]);

  const hideToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const clearAllToasts = useCallback(() => {
    setToasts([]);
  }, []);

  const positionClasses = {
    'top-right': 'top-4 right-4',
    'top-left': 'top-4 left-4',
    'bottom-right': 'bottom-4 right-4',
    'bottom-left': 'bottom-4 left-4',
    'top-center': 'top-4 left-1/2 -translate-x-1/2',
    'bottom-center': 'bottom-4 left-1/2 -translate-x-1/2',
  };

  const value = {
    showToast,
    hideToast,
    clearAllToasts,
  };

  return (
    <ToastContext.Provider value={value}>
      {children}
      {createPortal(
        <div
          className={cn(
            'fixed z-toast flex flex-col gap-2 max-w-md w-full pointer-events-none',
            positionClasses[position]
          )}
          role="region"
          aria-label="Notifications"
        >
          {toasts.map((toast) => (
            <div key={toast.id} className="pointer-events-auto w-full">
              <ToastItem toast={toast} onClose={hideToast} />
            </div>
          ))}
        </div>,
        document.body
      )}
    </ToastContext.Provider>
  );
};

// Toast hook for direct usage
export const useToastMessage = () => {
  const { showToast } = useToast();
  return {
    success: (message: string, title?: string) => showToast(message, 'success', { title }),
    error: (message: string, title?: string) => showToast(message, 'error', { title }),
    warning: (message: string, title?: string) => showToast(message, 'warning', { title }),
    info: (message: string, title?: string) => showToast(message, 'info', { title }),
  };
};
