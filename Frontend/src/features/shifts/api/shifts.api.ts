import { createId } from "@/lib/random-id";
import { api, pathSegment } from "@/lib/api/client";
import type { ApiRequestOptions } from "@/types/api.types";
import type {
  CashMovement,
  CashMovementType,
  CashierShift,
  ShiftClosingPreview,
  ShiftPaymentHistory,
  ShiftStatus,
} from "../shifts.types";
const withQuery = (
  options: ApiRequestOptions | undefined,
  query: Record<string, string | number | undefined>,
): ApiRequestOptions => ({ ...options, query });
export const shiftsApi = {
  open: (payload: { openingFloat: number }, options?: ApiRequestOptions) =>
    api.post<CashierShift>("/shifts/open", payload, {
      ...options,
      idempotencyKey: options?.idempotencyKey ?? createId(),
    }),
  current: (options?: ApiRequestOptions) =>
    api.get<CashierShift>("/shifts/current", options),
  list: (
    filters: { page?: number; limit?: number; status?: ShiftStatus } = {},
    options?: ApiRequestOptions,
  ) => api.get<CashierShift[]>("/shifts", withQuery(options, filters)),
  get: (id: string, options?: ApiRequestOptions) =>
    api.get<CashierShift>(`/shifts/${pathSegment(id)}`, options),
  movements: (id: string, options?: ApiRequestOptions) =>
    api.get<CashMovement[]>(
      `/shifts/${pathSegment(id)}/cash-movements`,
      options,
    ),
  payments: (id: string, page = 1, limit = 20, options?: ApiRequestOptions) =>
    api.get<ShiftPaymentHistory>(
      `/shifts/${pathSegment(id)}/payments`,
      withQuery(options, { page, limit }),
    ),
  movement: (
    id: string,
    payload: { movementType: CashMovementType; amount: number; reason: string },
    options?: ApiRequestOptions,
  ) =>
    api.post<CashMovement>(
      `/shifts/${pathSegment(id)}/cash-movements`,
      payload,
      { ...options, idempotencyKey: options?.idempotencyKey ?? createId() },
    ),
  preview: (id: string, options?: ApiRequestOptions) =>
    api.post<ShiftClosingPreview>(
      `/shifts/${pathSegment(id)}/closing-preview`,
      undefined,
      options,
    ),
  close: (
    id: string,
    payload: {
      paymentCounts: Array<{ paymentMethodId: string; countedAmount: number }>;
      closingNotes?: string;
    },
    options?: ApiRequestOptions,
  ) =>
    api.post<CashierShift>(`/shifts/${pathSegment(id)}/close`, payload, {
      ...options,
      idempotencyKey: options?.idempotencyKey ?? createId(),
    }),
};
