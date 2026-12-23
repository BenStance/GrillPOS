import { createId } from "@/lib/random-id";
// /features/sales/hooks/usePOSOrder.ts
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { posApi } from "@/features/sales/api/pos.api";
import { posKeys } from "@/features/sales/api/pos.keys";
import type {
  PosCreateOrder,
  PosOrder,
  PosOrderLineInput,
  PosUpdateLineInput,
  PosUpdateOrderInput,
  PosDiscountInput,
  PosPaymentInput,
  PosPaymentResult,
  PosPayment,
  PosReceipt,
} from "@/features/sales/types/pos.types";
import { useToast } from "@/components/ui/Toast";
import type { ApiError } from "@/types/api.types";

// ============================================================================
// TYPES
// ============================================================================

interface UsePOSOrderOptions {
  orderId: string | null;
  /** Called with the newly created order id after createOrder succeeds. */
  onCreateSuccess?: (order: PosOrder) => void;
  /** Called after any mutation that changes order state. */
  onChange?: (order: PosOrder) => void;
}

// ============================================================================
// HOOK
// ============================================================================

/**
 * Manages a single POS order: load, create, mutate lines, apply discount,
 * void, close, pay, print receipt.
 *
 * All mutations invalidate `posKeys.order(orderId)` so the order is
 * re-fetched with the authoritative server state (totals, version, status).
 * Never trust locally computed totals.
 */
export function usePOSOrder({
  orderId,
  onCreateSuccess,
  onChange,
}: UsePOSOrderOptions) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  // ----------------------------------------------------------------
  // Order Query
  // ----------------------------------------------------------------
  const orderQuery = useQuery({
    queryKey: posKeys.order(orderId ?? undefined),
    queryFn: ({ signal }) => posApi.order(orderId!, { signal }),
    enabled: !!orderId,
    staleTime: 10_000,
    refetchInterval: false,
  });

  const order = orderQuery.data?.data ?? null;

  // ----------------------------------------------------------------
  // Helpers
  // ----------------------------------------------------------------
  const invalidateOrder = (id: string) => {
    queryClient.invalidateQueries({ queryKey: posKeys.order(id) });
    queryClient.invalidateQueries({ queryKey: posKeys.orderPayments(id) });
    queryClient.invalidateQueries({ queryKey: posKeys.orderReceipt(id) });
    // Tabs may also be affected if this order is on a tab
    queryClient.invalidateQueries({ queryKey: posKeys.all });
  };

  const handleSuccess = (
    result: PosOrder | PosPaymentResult,
    silent = false,
  ) => {
    const updatedOrder =
      "order" in result && "payments" in result ? result.order : result;

    if (!silent) {
      queryClient.invalidateQueries({
        queryKey: posKeys.order(updatedOrder.id),
      });
    }

    onChange?.(updatedOrder);
  };

  const handleError = (error: ApiError, fallback: string) => {
    showToast(error.message || fallback, "error");
  };

  // ----------------------------------------------------------------
  // Create Order
  // ----------------------------------------------------------------
  const createOrder = useMutation({
    mutationFn: (payload: PosCreateOrder) =>
      posApi.createOrder(payload, {
        idempotencyKey: createId(),
      }),
    onSuccess: (response) => {
      const newOrder = response.data;
      queryClient.setQueryData(posKeys.order(newOrder.id), response);
      onCreateSuccess?.(newOrder);
    },
    onError: (err: ApiError) => handleError(err, "Failed to create order"),
  });

  // ----------------------------------------------------------------
  // Update Order Notes
  // ----------------------------------------------------------------
  const updateOrder = useMutation({
    mutationFn: (payload: PosUpdateOrderInput) => {
      if (!orderId) throw new Error("No order id");
      return posApi.updateOrder(orderId, payload);
    },
    onSuccess: (response) => handleSuccess(response.data),
    onError: (err: ApiError) => handleError(err, "Failed to update order"),
  });

  // ----------------------------------------------------------------
  // Add Line
  // ----------------------------------------------------------------
  const addLine = useMutation({
    mutationFn: (payload: PosOrderLineInput) => {
      if (!orderId) throw new Error("No order id");
      return posApi.addLine(orderId, payload, {
        idempotencyKey: createId(),
      });
    },
    onSuccess: (response) => handleSuccess(response.data),
    onError: (err: ApiError) => handleError(err, "Failed to add item"),
  });

  const addLines = useMutation({
    mutationFn: ({
      orderId: targetOrderId,
      lines,
    }: {
      orderId?: string;
      lines: PosOrderLineInput[];
    }) => {
      const id = targetOrderId ?? orderId;
      if (!id) throw new Error("No order id");
      return posApi.addLines(id, lines, {
        idempotencyKey: createId(),
      });
    },
    onSuccess: (response) => handleSuccess(response.data),
    onError: (err: ApiError) => handleError(err, "Failed to add order items"),
  });

  // ----------------------------------------------------------------
  // Update Line
  // ----------------------------------------------------------------
  const updateLine = useMutation({
    mutationFn: ({
      lineId,
      ...payload
    }: PosUpdateLineInput & { lineId: string }) => {
      if (!orderId) throw new Error("No order id");
      return posApi.updateLine(orderId, lineId, payload);
    },
    onSuccess: (response) => handleSuccess(response.data),
    onError: (err: ApiError) => handleError(err, "Failed to update item"),
  });

  // ----------------------------------------------------------------
  // Delete Line
  // ----------------------------------------------------------------
  const deleteLine = useMutation({
    mutationFn: (lineId: string) => {
      if (!orderId) throw new Error("No order id");
      return posApi.deleteLine(orderId, lineId);
    },
    onSuccess: (response) => handleSuccess(response.data),
    onError: (err: ApiError) => handleError(err, "Failed to remove item"),
  });

  // ----------------------------------------------------------------
  // Send to Kitchen/Bar
  // ----------------------------------------------------------------
  const send = useMutation({
    mutationFn: (targetOrderId?: string) => {
      const id = targetOrderId ?? orderId;
      if (!id) throw new Error("No order id");
      return posApi.send(id, {
        idempotencyKey: createId(),
      });
    },
    onSuccess: (_response, targetOrderId) => {
      const id = targetOrderId ?? orderId;
      if (id) invalidateOrder(id);
      showToast("Order sent to preparation", "success");
    },
    onError: (err: ApiError) => handleError(err, "Failed to send order"),
  });

  // ----------------------------------------------------------------
  // Apply Discount
  // ----------------------------------------------------------------
  const applyDiscount = useMutation({
    mutationFn: (payload: PosDiscountInput) => {
      if (!orderId) throw new Error("No order id");
      return posApi.discount(orderId, {
        ...payload,
        version: payload.version ?? order?.version,
      });
    },
    onSuccess: (_response) => {
      if (orderId) invalidateOrder(orderId);
      showToast("Discount applied", "success");
    },
    onError: (err: ApiError) => handleError(err, "Failed to apply discount"),
  });

  // ----------------------------------------------------------------
  // Void Order
  // ----------------------------------------------------------------
  const voidOrder = useMutation({
    mutationFn: (reason: string) => {
      if (!orderId) throw new Error("No order id");
      return posApi.voidOrder(orderId, reason, {
        idempotencyKey: createId(),
      });
    },
    onSuccess: (response) => {
      handleSuccess(response.data);
      showToast("Order voided", "success");
    },
    onError: (err: ApiError) => handleError(err, "Failed to void order"),
  });

  // ----------------------------------------------------------------
  // Close Order
  // ----------------------------------------------------------------
  const closeOrder = useMutation({
    mutationFn: () => {
      if (!orderId) throw new Error("No order id");
      return posApi.closeOrder(orderId, {
        idempotencyKey: createId(),
      });
    },
    onSuccess: (response) => {
      handleSuccess(response.data);
      showToast("Order closed", "success");
    },
    onError: (err: ApiError) => handleError(err, "Failed to close order"),
  });

  // ----------------------------------------------------------------
  // Open Tab
  // ----------------------------------------------------------------
  const openTab = useMutation({
    mutationFn: () => {
      if (!orderId) throw new Error("No order id");
      return posApi.openTab(orderId, {
        idempotencyKey: createId(),
      });
    },
    onSuccess: (response) => {
      handleSuccess(response.data);
      queryClient.invalidateQueries({ queryKey: posKeys.tabs() });
      showToast("Tab opened", "success");
    },
    onError: (err: ApiError) => handleError(err, "Failed to open tab"),
  });

  // ----------------------------------------------------------------
  // Submit Payment
  // ----------------------------------------------------------------
  const pay = useMutation({
    mutationFn: (payload: PosPaymentInput) => {
      if (!orderId) throw new Error("No order id");
      return posApi.pay(orderId, payload, { idempotencyKey: createId() });
    },
    onSuccess: (response) => {
      const result = response.data;
      queryClient.invalidateQueries({
        queryKey: posKeys.order(result.order.id),
      });
      queryClient.invalidateQueries({
        queryKey: posKeys.orderPayments(result.order.id),
      });
      queryClient.invalidateQueries({ queryKey: posKeys.tabs() });
      onChange?.(result.order);
      if (result.amountDue <= 0) {
        showToast("Payment complete", "success");
      } else {
        showToast(
          `Partial payment recorded. Balance: ${result.amountDue.toLocaleString()}`,
          "info",
        );
      }
    },
    onError: (err: ApiError) => handleError(err, "Failed to process payment"),
  });

  // ----------------------------------------------------------------
  // Void Payment
  // ----------------------------------------------------------------
  const voidPayment = useMutation({
    mutationFn: ({
      paymentId,
      reason,
    }: {
      paymentId: string;
      reason: string;
    }) => {
      if (!orderId) throw new Error("No order id");
      return posApi.voidPayment(orderId, paymentId, reason, {
        idempotencyKey: createId(),
      });
    },
    onSuccess: () => {
      if (!orderId) return;
      invalidateOrder(orderId);
      showToast("Payment voided", "success");
    },
    onError: (err: ApiError) => handleError(err, "Failed to void payment"),
  });

  // ----------------------------------------------------------------
  // Return
  // ----------------------------------------------------------------
  return {
    // Query state
    order,
    isLoading: orderQuery.isLoading,
    isFetching: orderQuery.isFetching,
    isError: orderQuery.isError,
    error: (orderQuery.error as ApiError) ?? null,
    refetchOrder: orderQuery.refetch,

    // Mutations
    createOrder,
    updateOrder,
    addLine,
    addLines,
    updateLine,
    deleteLine,
    send,
    applyDiscount,
    voidOrder,
    closeOrder,
    openTab,
    pay,
    voidPayment,

    // Mutation state shortcuts
    isMutating:
      createOrder.isPending ||
      updateOrder.isPending ||
      addLine.isPending ||
      addLines.isPending ||
      updateLine.isPending ||
      deleteLine.isPending ||
      send.isPending ||
      applyDiscount.isPending ||
      voidOrder.isPending ||
      closeOrder.isPending ||
      openTab.isPending ||
      pay.isPending ||
      voidPayment.isPending,
  };
}

// ============================================================================
// RECEIPT HOOK (separate for clarity)
// ============================================================================

interface UsePOSReceiptOptions {
  orderId: string | null;
  enabled?: boolean;
}

export function usePOSReceipt({
  orderId,
  enabled = true,
}: UsePOSReceiptOptions) {
  const query = useQuery({
    queryKey: posKeys.orderReceipt(orderId ?? undefined),
    queryFn: ({ signal }) => posApi.receipt(orderId!, { signal }),
    enabled: enabled && !!orderId,
    staleTime: 60_000,
  });

  return {
    receipt: query.data?.data as PosReceipt | undefined,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    error: (query.error as ApiError) ?? null,
    refetch: query.refetch,
  };
}

// ============================================================================
// ORDER PAYMENTS HOOK
// ============================================================================

interface UsePOSOrderPaymentsOptions {
  orderId: string | null;
  enabled?: boolean;
}

export function usePOSOrderPayments({
  orderId,
  enabled = true,
}: UsePOSOrderPaymentsOptions) {
  const query = useQuery({
    queryKey: posKeys.orderPayments(orderId ?? undefined),
    queryFn: ({ signal }) => posApi.payments(orderId!, { signal }),
    enabled: enabled && !!orderId,
    staleTime: 15_000,
  });

  return {
    payments: (query.data?.data ?? []) as PosPayment[],
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    error: (query.error as ApiError) ?? null,
    refetch: query.refetch,
  };
}
