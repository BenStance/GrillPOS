import { createId } from "@/lib/random-id";
// /features/sales/api/pos.api.ts
import { api, pathSegment } from "@/lib/api/client";
import type { ApiQuery, ApiRequestOptions } from "@/types/api.types";
import type {
  PosScope,
  PosInitialization,
  PosMenu,
  PosTables,
  PosTabs,
  PosOrder,
  PosOrderList,
  PosOrderTicket,
  PosCreateOrderInput,
  PosAddLineInput,
  PosUpdateLineInput,
  PosUpdateOrderInput,
  PosDiscountInput,
  PosPaymentInput,
  PosPaymentResult,
  PosPayment,
  PosReceipt,
  ServiceTable,
  ServiceTableInput,
  ServiceTableOperationalStatus,
} from "@/features/sales/types/pos.types";

// ============================================================================
// HELPERS
// ============================================================================

const query = (
  value: Record<string, string | number | undefined>,
  request?: ApiRequestOptions,
): ApiRequestOptions => ({
  ...request,
  query: value as ApiQuery,
});

// ============================================================================
// API
// ============================================================================

export const posApi = {
  // ----------------------------------------------------------------
  // Initialization
  // ----------------------------------------------------------------
  initialize: (scope: PosScope, request?: ApiRequestOptions) =>
    api.get<PosInitialization>(
      "/pos/initialize",
      query(
        {
          branchId: scope.branchId,
          stockLocationId: scope.stockLocationId,
        },
        request,
      ),
    ),

  // ----------------------------------------------------------------
  // Menu
  // ----------------------------------------------------------------
  menu: (
    filters: PosScope & {
      categoryId?: string;
      search?: string;
      page?: number;
      limit?: number;
    },
    request?: ApiRequestOptions,
  ) =>
    api.get<PosMenu>(
      "/pos/menu",
      query(
        {
          branchId: filters.branchId,
          stockLocationId: filters.stockLocationId,
          categoryId: filters.categoryId,
          search: filters.search,
          page: filters.page,
          limit: filters.limit,
        },
        request,
      ),
    ),

  // ----------------------------------------------------------------
  // Tables
  // ----------------------------------------------------------------
  tables: (branchId: string, request?: ApiRequestOptions) =>
    api.get<PosTables>("/pos/tables", query({ branchId }, request)),

  // ----------------------------------------------------------------
  // Tabs
  // ----------------------------------------------------------------
  tabs: (
    filters: PosScope & {
      status?: string;
      page?: number;
      limit?: number;
    },
    request?: ApiRequestOptions,
  ) =>
    api.get<PosTabs>(
      "/pos/tabs",
      query(
        {
          branchId: filters.branchId,
          stockLocationId: filters.stockLocationId,
          status: filters.status,
          page: filters.page,
          limit: filters.limit,
        },
        request,
      ),
    ),

  openTab: (orderId: string, request?: ApiRequestOptions) =>
    api.post<PosOrder>(
      `/pos/orders/${pathSegment(orderId)}/open-tab`,
      undefined,
      request,
    ),

  closeTab: (tabId: string, request?: ApiRequestOptions) =>
    api.post<PosOrder>(
      `/pos/tabs/${pathSegment(tabId)}/close`,
      undefined,
      request,
    ),

  // ----------------------------------------------------------------
  // Orders
  // ----------------------------------------------------------------
  orders: (
    filters: PosScope & {
      status?: string;
      orderType?: string;
      search?: string;
      page?: number;
      limit?: number;
    },
    request?: ApiRequestOptions,
  ) => api.get<PosOrderList>("/pos/orders", query(filters, request)),

  createOrder: (payload: PosCreateOrderInput, request?: ApiRequestOptions) =>
    api.post<PosOrder>("/pos/orders", payload, request),

  order: (orderId: string, request?: ApiRequestOptions) =>
    api.get<PosOrder>(`/pos/orders/${pathSegment(orderId)}`, request),

  updateOrder: (
    orderId: string,
    payload: PosUpdateOrderInput,
    request?: ApiRequestOptions,
  ) =>
    api.patch<PosOrder>(
      `/pos/orders/${pathSegment(orderId)}`,
      payload,
      request,
    ),

  // ----------------------------------------------------------------
  // Order lines
  // ----------------------------------------------------------------
  addLine: (
    orderId: string,
    payload: PosAddLineInput,
    request?: ApiRequestOptions,
  ) =>
    api.post<PosOrder>(
      `/pos/orders/${pathSegment(orderId)}/lines`,
      payload,
      request,
    ),

  addLines: (
    orderId: string,
    lines: PosAddLineInput[],
    request?: ApiRequestOptions,
  ) =>
    api.post<PosOrder>(
      `/pos/orders/${pathSegment(orderId)}/lines/batch`,
      { lines },
      request,
    ),

  updateLine: (
    orderId: string,
    lineId: string,
    payload: PosUpdateLineInput,
    request?: ApiRequestOptions,
  ) =>
    api.patch<PosOrder>(
      `/pos/orders/${pathSegment(orderId)}/lines/${pathSegment(lineId)}`,
      payload,
      request,
    ),

  deleteLine: (orderId: string, lineId: string, request?: ApiRequestOptions) =>
    api.delete<PosOrder>(
      `/pos/orders/${pathSegment(orderId)}/lines/${pathSegment(lineId)}`,
      request,
    ),

  // ----------------------------------------------------------------
  // Order lifecycle
  // ----------------------------------------------------------------
  send: (orderId: string, request?: ApiRequestOptions) =>
    api.post<PosOrderTicket[]>(
      `/pos/orders/${pathSegment(orderId)}/send`,
      undefined,
      // NOTE: caller should pass { idempotencyKey: createId() }
      // via ApiRequestOptions to guarantee at-most-once delivery.
      request,
    ),

  discount: (
    orderId: string,
    payload: PosDiscountInput,
    request?: ApiRequestOptions,
  ) =>
    api.post<PosOrder>(
      `/pos/orders/${pathSegment(orderId)}/discount`,
      payload,
      request,
    ),

  voidOrder: (orderId: string, reason: string, request?: ApiRequestOptions) =>
    api.post<PosOrder>(
      `/pos/orders/${pathSegment(orderId)}/void`,
      { reason },
      request,
    ),

  closeOrder: (orderId: string, request?: ApiRequestOptions) =>
    api.post<PosOrder>(
      `/pos/orders/${pathSegment(orderId)}/close`,
      undefined,
      request,
    ),

  // ----------------------------------------------------------------
  // Payments
  // ----------------------------------------------------------------
  payments: (orderId: string, request?: ApiRequestOptions) =>
    api.get<PosPayment[]>(
      `/pos/orders/${pathSegment(orderId)}/payments`,
      request,
    ),

  pay: (
    orderId: string,
    payload: PosPaymentInput,
    request?: ApiRequestOptions,
  ) =>
    api.post<PosPaymentResult>(
      `/pos/orders/${pathSegment(orderId)}/payments`,
      payload,
      // NOTE: caller should pass { idempotencyKey } to prevent duplicate
      // payments on retry.
      request,
    ),

  voidPayment: (
    orderId: string,
    paymentId: string,
    reason: string,
    request?: ApiRequestOptions,
  ) =>
    api.post<PosPayment>(
      `/pos/orders/${pathSegment(orderId)}/payments/${pathSegment(paymentId)}/void`,
      { reason },
      request,
    ),

  // ----------------------------------------------------------------
  // Receipt
  // ----------------------------------------------------------------
  receipt: (orderId: string, request?: ApiRequestOptions) =>
    api.get<PosReceipt>(`/pos/orders/${pathSegment(orderId)}/receipt`, request),

  // ----------------------------------------------------------------
  // Administrative service tables (kept from previous version)
  // ----------------------------------------------------------------
  list: (
    filters: { branchId: string; page?: number; limit?: number },
    options?: ApiRequestOptions,
  ) => api.get<ServiceTable[]>("/service-tables", query(filters, options)),

  create: (payload: ServiceTableInput, options?: ApiRequestOptions) =>
    api.post<ServiceTable>("/service-tables", payload, options),

  get: (id: string, options?: ApiRequestOptions) =>
    api.get<ServiceTable>(`/service-tables/${pathSegment(id)}`, options),

  update: (
    id: string,
    payload: ServiceTableInput,
    options?: ApiRequestOptions,
  ) =>
    api.put<ServiceTable>(
      `/service-tables/${pathSegment(id)}`,
      payload,
      options,
    ),

  status: (
    id: string,
    payload: { status: ServiceTableOperationalStatus },
    options?: ApiRequestOptions,
  ) =>
    api.patch<ServiceTable>(
      `/service-tables/${pathSegment(id)}/status`,
      payload,
      options,
    ),
};

// ============================================================================
// RE-EXPORT TYPES FOR CONVENIENCE
// ============================================================================

export type {
  PosScope,
  PosInitialization,
  PosMenu,
  PosMenuItem,
  PosMenu as PosMenuResponse,
  PosTables,
  PosTable,
  PosTabs,
  PosTab,
  PosOrder,
  PosOrderLine,
  PosOrderStatus,
  PosOrderType,
  PosPayment,
  PosPaymentInput,
  PosPaymentResult,
  PosPaymentTender,
  PosReceipt,
  PosCreateOrderInput,
  PosAddLineInput,
  PosUpdateLineInput,
  PosDiscountInput,
} from "@/features/sales/types/pos.types";
