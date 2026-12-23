// /components/common/LoadingScreen.tsx
import React, { forwardRef, type HTMLAttributes } from "react";
import { cn } from "@/utils/cn";
import logo from "@/assets/images/logo.png";

interface LoadingScreenProps {
  fullScreen?: boolean;
  size?: "sm" | "md" | "lg" | "xl";
  text?: string;
  className?: string;
}

const sizeClasses = {
  sm: { frame: "h-10 w-10", logo: "h-4", ring: "inset-0 border-2" },
  md: { frame: "h-14 w-14", logo: "h-6", ring: "inset-0 border-2" },
  lg: { frame: "h-20 w-20", logo: "h-8", ring: "inset-0 border-[3px]" },
  xl: { frame: "h-28 w-28", logo: "h-11", ring: "inset-0 border-4" },
};

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  fullScreen = false,
  size = "lg",
  text = "Loading...",
  className,
}) => {
  const dimensions = sizeClasses[size];
  const content = (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-5",
        className,
      )}
      role="status"
      aria-live="polite"
      aria-label={text || "Loading"}
    >
      <div className={cn("relative grid place-items-center", dimensions.frame)}>
        <span
          className={cn(
            "absolute animate-spin rounded-full border-primary/20 border-t-primary",
            dimensions.ring,
          )}
        />
        <span className="absolute inset-[7px] animate-[spin_1.4s_linear_infinite_reverse] rounded-full border border-accent/20 border-b-accent" />
        <img
          src={logo}
          alt=""
          className={cn(
            "relative w-auto animate-pulse object-contain",
            dimensions.logo,
          )}
        />
      </div>
      {text && (
        <div className="text-center">
          <p className="text-sm font-medium text-foreground">{text}</p>
          <span className="mx-auto mt-2 block h-1 w-20 overflow-hidden rounded-full bg-primary/10">
            <span className="block h-full w-1/2 animate-pulse rounded-full bg-gradient-to-r from-primary to-accent" />
          </span>
        </div>
      )}
    </div>
  );

  if (fullScreen) {
    return (
      <div className="fixed inset-0 z-[9999] flex min-h-[100dvh] w-full items-center justify-center bg-background/90 backdrop-blur-md">
        {content}
      </div>
    );
  }

  return content;
};

// Skeleton loading variants
interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  variant?: "text" | "circle" | "rect";
  width?: string | number;
  height?: string | number;
  animated?: boolean;
}

export const Skeleton = forwardRef<HTMLDivElement, SkeletonProps>(
  (
    { className, variant = "text", width, height, animated = true, ...props },
    ref,
  ) => {
    const variantClasses = {
      text: "rounded",
      circle: "rounded-full",
      rect: "rounded-md",
    };

    return (
      <div
        ref={ref}
        className={cn(
          "bg-muted-background",
          animated && "animate-pulse",
          variantClasses[variant],
          className,
        )}
        style={{
          width: width,
          height: height || (variant === "text" ? "1em" : undefined),
        }}
        {...props}
      />
    );
  },
);

Skeleton.displayName = "Skeleton";
