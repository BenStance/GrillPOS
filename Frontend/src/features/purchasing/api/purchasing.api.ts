import { createId } from "@/lib/random-id";
import { api, pathSegment } from "@/lib/api/client";
import type { ApiRequestOptions } from "@/types/api.types";
import type {
  DocumentPage,
  GoodsReceipt,
  GoodsReceiptInput,
  PurchaseOrder,
  PurchaseOrderInput,
  PurchaseOrderUpdateInput,
  PurchaseReturn,
  PurchaseReturnInput,
  PurchasingFilters,
  SupplierInvoice,
  SupplierInvoiceInput,
} from "../purchasing.types";

const optionsWithQuery = (
  filters: PurchasingFilters,
  options?: ApiRequestOptions,
): ApiRequestOptions => ({ ...options, query: filters });

export const purchasingApi = {
  pos: (filters: PurchasingFilters = {}, options?: ApiRequestOptions) =>
    api.get<DocumentPage<PurchaseOrder>>(
      "/purchase-orders",
      optionsWithQuery(filters, options),
    ),
  po: (payload: PurchaseOrderInput, options?: ApiRequestOptions) =>
    api.post<PurchaseOrder>("/purchase-orders", payload, {
      ...options,
      idempotencyKey: options?.idempotencyKey ?? createId(),
    }),
  getPo: (id: string, options?: ApiRequestOptions) =>
    api.get<PurchaseOrder>(`/purchase-orders/${pathSegment(id)}`, options),
  updatePo: (
    id: string,
    payload: PurchaseOrderUpdateInput,
    options?: ApiRequestOptions,
  ) =>
    api.put<PurchaseOrder>(
      `/purchase-orders/${pathSegment(id)}`,
      payload,
      options,
    ),
  open: (id: string, options?: ApiRequestOptions) =>
    api.post<PurchaseOrder>(
      `/purchase-orders/${pathSegment(id)}/open`,
      undefined,
      options,
    ),
  cancel: (id: string, options?: ApiRequestOptions) =>
    api.post<PurchaseOrder>(
      `/purchase-orders/${pathSegment(id)}/cancel`,
      undefined,
      options,
    ),
  receipts: (filters: PurchasingFilters = {}, options?: ApiRequestOptions) =>
    api.get<DocumentPage<GoodsReceipt>>(
      "/goods-receipts",
      optionsWithQuery(filters, options),
    ),
  receipt: (payload: GoodsReceiptInput, options?: ApiRequestOptions) =>
    api.post<GoodsReceipt>("/goods-receipts", payload, {
      ...options,
      idempotencyKey: options?.idempotencyKey ?? createId(),
    }),
  getReceipt: (id: string, options?: ApiRequestOptions) =>
    api.get<GoodsReceipt>(`/goods-receipts/${pathSegment(id)}`, options),
  post: (id: string, options?: ApiRequestOptions) =>
    api.post<GoodsReceipt>(
      `/goods-receipts/${pathSegment(id)}/post`,
      undefined,
      options,
    ),
  invoices: (filters: PurchasingFilters = {}, options?: ApiRequestOptions) =>
    api.get<DocumentPage<SupplierInvoice>>(
      "/supplier-invoices",
      optionsWithQuery(filters, options),
    ),
  invoice: (id: string, options?: ApiRequestOptions) =>
    api.get<SupplierInvoice>(`/supplier-invoices/${pathSegment(id)}`, options),
  createInvoice: (payload: SupplierInvoiceInput, options?: ApiRequestOptions) =>
    api.post<SupplierInvoice>("/supplier-invoices", payload, {
      ...options,
      idempotencyKey: options?.idempotencyKey ?? createId(),
    }),
  postInvoice: (id: string, options?: ApiRequestOptions) =>
    api.post<SupplierInvoice>(
      `/supplier-invoices/${pathSegment(id)}/post`,
      undefined,
      options,
    ),
  returns: (filters: PurchasingFilters = {}, options?: ApiRequestOptions) =>
    api.get<DocumentPage<PurchaseReturn>>(
      "/purchase-returns",
      optionsWithQuery(filters, options),
    ),
  getReturn: (id: string, options?: ApiRequestOptions) =>
    api.get<PurchaseReturn>(`/purchase-returns/${pathSegment(id)}`, options),
  createReturn: (payload: PurchaseReturnInput, options?: ApiRequestOptions) =>
    api.post<PurchaseReturn>("/purchase-returns", payload, {
      ...options,
      idempotencyKey: options?.idempotencyKey ?? createId(),
    }),
  postReturn: (id: string, options?: ApiRequestOptions) =>
    api.post<PurchaseReturn>(
      `/purchase-returns/${pathSegment(id)}/post`,
      undefined,
      options,
    ),
  cancelReturn: (id: string, options?: ApiRequestOptions) =>
    api.post<PurchaseReturn>(
      `/purchase-returns/${pathSegment(id)}/cancel`,
      undefined,
      options,
    ),
};
