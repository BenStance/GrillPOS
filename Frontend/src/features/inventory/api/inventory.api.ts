import { createId } from "@/lib/random-id";
import { api, pathSegment } from "@/lib/api/client";
import type { ApiQuery, ApiRequestOptions } from "@/types/api.types";
import type {
  AdjustmentInput,
  BalanceFilters,
  CountInput,
  DocumentFilters,
  InventoryBalance,
  InventoryDocument,
  InventoryList,
  LedgerEntry,
  LedgerFilters,
  RequisitionInput,
  TransferInput,
} from "../inventory.types";
const query = (
  options: ApiRequestOptions | undefined,
  filters: object,
): ApiRequestOptions => ({ ...options, query: filters as ApiQuery });
const idempotent = (options?: ApiRequestOptions): ApiRequestOptions => ({
  ...options,
  idempotencyKey: options?.idempotencyKey ?? createId(),
});
export const inventoryApi = {
  balances: (filters: BalanceFilters = {}, options?: ApiRequestOptions) =>
    api.get<InventoryBalance[]>("/inventory/balances", query(options, filters)),
  product: (
    productId: string,
    filters: BalanceFilters = {},
    options?: ApiRequestOptions,
  ) =>
    api.get<InventoryBalance[]>(
      `/inventory/balances/${pathSegment(productId)}`,
      query(options, filters),
    ),
  ledger: (filters: LedgerFilters = {}, options?: ApiRequestOptions) =>
    api.get<LedgerEntry[]>("/inventory/ledger", query(options, filters)),
  entry: (id: string, options?: ApiRequestOptions) =>
    api.get<LedgerEntry>(`/inventory/ledger/${pathSegment(id)}`, options),
  adjustments: (filters: DocumentFilters = {}, options?: ApiRequestOptions) =>
    api.get<InventoryList<InventoryDocument>>(
      "/inventory/adjustments",
      query(options, filters),
    ),
  adjustment: (id: string, options?: ApiRequestOptions) =>
    api.get<InventoryDocument>(
      `/inventory/adjustments/${pathSegment(id)}`,
      options,
    ),
  createAdjustment: (payload: AdjustmentInput, options?: ApiRequestOptions) =>
    api.post<InventoryDocument>(
      "/inventory/adjustments",
      payload,
      idempotent(options),
    ),
  postAdjustment: (id: string, options?: ApiRequestOptions) =>
    api.post<InventoryDocument>(
      `/inventory/adjustments/${pathSegment(id)}/post`,
      undefined,
      idempotent(options),
    ),
  cancelAdjustment: (id: string, options?: ApiRequestOptions) =>
    api.post<InventoryDocument>(
      `/inventory/adjustments/${pathSegment(id)}/cancel`,
      undefined,
      idempotent(options),
    ),
  submitAdjustment: (id: string, options?: ApiRequestOptions) =>
    api.post(
      `/stock-adjustments/${pathSegment(id)}/submit-for-approval`,
      undefined,
      idempotent(options),
    ),
  transfers: (filters: DocumentFilters = {}, options?: ApiRequestOptions) =>
    api.get<InventoryList<InventoryDocument>>(
      "/inventory/transfers",
      query(options, filters),
    ),
  transfer: (id: string, options?: ApiRequestOptions) =>
    api.get<InventoryDocument>(
      `/inventory/transfers/${pathSegment(id)}`,
      options,
    ),
  createTransfer: (payload: TransferInput, options?: ApiRequestOptions) =>
    api.post<InventoryDocument>(
      "/inventory/transfers",
      payload,
      idempotent(options),
    ),
  dispatchTransfer: (id: string, options?: ApiRequestOptions) =>
    api.post<InventoryDocument>(
      `/inventory/transfers/${pathSegment(id)}/dispatch`,
      undefined,
      idempotent(options),
    ),
  receiveTransfer: (id: string, options?: ApiRequestOptions) =>
    api.post<InventoryDocument>(
      `/inventory/transfers/${pathSegment(id)}/receive`,
      undefined,
      idempotent(options),
    ),
  cancelTransfer: (id: string, options?: ApiRequestOptions) =>
    api.post<InventoryDocument>(
      `/inventory/transfers/${pathSegment(id)}/cancel`,
      undefined,
      idempotent(options),
    ),
  counts: (filters: DocumentFilters = {}, options?: ApiRequestOptions) =>
    api.get<InventoryList<InventoryDocument>>(
      "/inventory/stock-counts",
      query(options, filters),
    ),
  count: (id: string, options?: ApiRequestOptions) =>
    api.get<InventoryDocument>(
      `/inventory/stock-counts/${pathSegment(id)}`,
      options,
    ),
  createCount: (payload: CountInput, options?: ApiRequestOptions) =>
    api.post<InventoryDocument>(
      "/inventory/stock-counts",
      payload,
      idempotent(options),
    ),
  saveCount: (
    id: string,
    lines: Array<{ lineId: string; countedQuantity: number | null }>,
    options?: ApiRequestOptions,
  ) =>
    api.patch<InventoryDocument>(
      `/inventory/stock-counts/${pathSegment(id)}/lines`,
      { lines },
      options,
    ),
  postCount: (id: string, options?: ApiRequestOptions) =>
    api.post<InventoryDocument>(
      `/inventory/stock-counts/${pathSegment(id)}/post`,
      undefined,
      idempotent(options),
    ),
  cancelCount: (id: string, options?: ApiRequestOptions) =>
    api.post<InventoryDocument>(
      `/inventory/stock-counts/${pathSegment(id)}/cancel`,
      undefined,
      idempotent(options),
    ),
  requisitions: (filters: DocumentFilters = {}, options?: ApiRequestOptions) =>
    api.get<InventoryList<InventoryDocument>>(
      "/inventory/requisitions",
      query(options, filters),
    ),
  requisition: (id: string, options?: ApiRequestOptions) =>
    api.get<InventoryDocument>(
      `/inventory/requisitions/${pathSegment(id)}`,
      options,
    ),
  createRequisition: (payload: RequisitionInput, options?: ApiRequestOptions) =>
    api.post<InventoryDocument>(
      "/inventory/requisitions",
      payload,
      idempotent(options),
    ),
  submitRequisition: (id: string, options?: ApiRequestOptions) =>
    api.post<InventoryDocument>(
      `/inventory/requisitions/${pathSegment(id)}/submit`,
      undefined,
      idempotent(options),
    ),
  fulfilRequisition: (id: string, options?: ApiRequestOptions) =>
    api.post<InventoryDocument>(
      `/inventory/requisitions/${pathSegment(id)}/fulfil`,
      undefined,
      idempotent(options),
    ),
  cancelRequisition: (id: string, options?: ApiRequestOptions) =>
    api.post<InventoryDocument>(
      `/inventory/requisitions/${pathSegment(id)}/cancel`,
      undefined,
      idempotent(options),
    ),
};
