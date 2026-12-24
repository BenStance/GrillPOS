// /features/sales/hooks/usePOSInitialization.ts
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { posApi } from "@/features/sales/api/pos.api";
import { posKeys } from "@/features/sales/api/pos.keys";
import type {
  PosInitialization,
  PosPermissions,
  PosScope,
} from "@/features/sales/types/pos.types";
import type { ApiError } from "@/types/api.types";

// ============================================================================
// HOOK
// ============================================================================

interface UsePOSInitializationOptions {
  scope: PosScope | null;
  /** Refetch interval for shift + settings freshness (default 60s). */
  refetchInterval?: number | false;
  /** Enable the query. Set to false when scope is unknown. */
  enabled?: boolean;
}

interface UsePOSInitializationResult {
  data: PosInitialization | undefined;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  error: ApiError | null;
  refetch: () => void;

  /** Convenience accessors */
  shift: PosInitialization["shift"] | null;
  settings: PosInitialization["settings"] | null;
  paymentMethods: PosInitialization["paymentMethods"];
  permissions: PosPermissions | null;

  /** Derived flags for UI gating */
  isReady: boolean;
  hasOpenShift: boolean;
  requiresOrderShift: boolean;
  canCreateOrder: boolean;
  canApplyDiscount: boolean;
  canVoidOrder: boolean;
  canProcessPayment: boolean;
  canOpenTab: boolean;
}

/**
 * Loads POS initialization: branch, stock location, active shift,
 * settings, payment methods, and per-action permissions.
 *
 * Cache is scoped per (branchId, stockLocationId).
 * Auto-refetches every 60s so shift status stays fresh.
 */
export function usePOSInitialization({
  scope,
  refetchInterval = 60_000,
  enabled = true,
}: UsePOSInitializationOptions): UsePOSInitializationResult {
  const query = useQuery({
    queryKey: posKeys.initialize(scope ?? undefined),
    queryFn: ({ signal }) => posApi.initialize(scope!, { signal }),
    enabled: enabled && !!scope?.branchId,
    staleTime: 30_000,
    refetchInterval,
    placeholderData: (prev) => prev,
  });

  const data = query.data?.data;

  // ---- Derived flags ----
  const shift = data?.shift ?? null;
  const hasOpenShift = shift?.status === "OPEN";

  const permissions = data?.permissions ?? null;
  const requiresOrderShift = permissions?.requiresOrderShift ?? true;
  const canCreateOrder = !!permissions?.canCreateOrder && (hasOpenShift || !requiresOrderShift);
  const canApplyDiscount = !!permissions?.canApplyDiscount && hasOpenShift;
  const canVoidOrder = !!permissions?.canVoidOrder && hasOpenShift;
  const canProcessPayment = !!permissions?.canProcessPayment && hasOpenShift;
  const canOpenTab = !!permissions?.canOpenTab && (hasOpenShift || !requiresOrderShift);

  const isReady = !!data && !!data.branch && !!data.stockLocation;

  const refetch = useMemo(() => () => query.refetch(), [query]);

  return {
    data,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    error: (query.error as ApiError) ?? null,
    refetch,

    shift,
    settings: data?.settings ?? null,
    paymentMethods: data?.paymentMethods ?? [],
    permissions,

    isReady,
    hasOpenShift,
    requiresOrderShift,
    canCreateOrder,
    canApplyDiscount,
    canVoidOrder,
    canProcessPayment,
    canOpenTab,
  };
}
