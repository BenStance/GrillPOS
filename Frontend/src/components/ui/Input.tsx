// /components/ui/Input.tsx
import React, { forwardRef, InputHTMLAttributes, ReactNode, useState } from 'react';
import { cn } from '@/utils/cn';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helper?: string;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  onRightIconClick?: () => void;
  fullWidth?: boolean;
  containerClassName?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(({
  className,
  label,
  error,
  helper,
  leftIcon,
  rightIcon,
  onRightIconClick,
  fullWidth = true,
  containerClassName,
  id,
  type = 'text',
  disabled,
  ...props
}, ref) => {
  const inputId = id || `input-${Math.random().toString(36).substr(2, 9)}`;
  const [isFocused, setIsFocused] = useState(false);

  const hasError = !!error;
  const hasHelper = !!helper;

  return (
    <div className={cn('flex flex-col gap-1.5', fullWidth && 'w-full', containerClassName)}>
      {label && (
        <label
          htmlFor={inputId}
          className="text-sm font-medium text-foreground"
        >
          {label}
          {props.required && <span className="ml-1 text-destructive">*</span>}
        </label>
      )}

      <div className="relative">
        {leftIcon && (
          <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-muted-foreground">
            {leftIcon}
          </div>
        )}

        <input
          ref={ref}
          id={inputId}
          type={type}
          disabled={disabled}
          onFocus={(e) => {
            setIsFocused(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            props.onBlur?.(e);
          }}
          className={cn(
            'w-full rounded-md border bg-surface px-3 py-2 text-sm text-foreground',
            'placeholder:text-muted-foreground',
            'transition-all duration-200',
            'focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent',
            'disabled:cursor-not-allowed disabled:opacity-50',
            leftIcon && 'pl-10',
            rightIcon && 'pr-10',
            hasError && 'border-destructive focus:ring-destructive',
            !hasError && 'border-border',
            className
          )}
          {...props}
        />

        {rightIcon && (
          <button
            type="button"
            onClick={onRightIconClick}
            className={cn(
              'absolute inset-y-0 right-0 flex items-center pr-3',
              'text-muted-foreground hover:text-foreground transition-colors',
              onRightIconClick && 'cursor-pointer',
              !onRightIconClick && 'pointer-events-none'
            )}
          >
            {rightIcon}
          </button>
        )}
      </div>

      {hasHelper && !hasError && (
        <p className="text-sm text-muted-foreground">{helper}</p>
      )}

      {hasError && (
        <p className="text-sm text-destructive">{error}</p>
      )}
    </div>
  );
});

Input.displayName = 'Input';

// Search Input with built-in debounce
interface SearchInputProps extends Omit<InputProps, 'type' | 'onChange'> {
  onSearch: (value: string) => void;
  debounceDelay?: number;
}

export const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(({
  onSearch,
  debounceDelay = 300,
  className,
  ...props
}, ref) => {
  const [value, setValue] = useState('');
  const [debounceTimer, setDebounceTimer] = useState<NodeJS.Timeout | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setValue(newValue);

    if (debounceTimer) {
      clearTimeout(debounceTimer);
    }

    const timer = setTimeout(() => {
      onSearch(newValue);
    }, debounceDelay);

    setDebounceTimer(timer);
  };

  return (
    <Input
      ref={ref}
      type="search"
      className={cn('pl-10', className)}
      leftIcon={
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
      }
      onChange={handleChange}
      value={value}
      {...props}
    />
  );
});

SearchInput.displayName = 'SearchInput';