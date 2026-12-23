import { api, pathSegment } from "@/lib/api/client";
import type { ApiRequestOptions } from "@/types/api.types";

export const accountsPayableApi = {
  invoices: (options?: ApiRequestOptions) =>
    api.get("/accounts-payable/invoices", options),
  invoice: (id: string, options?: ApiRequestOptions) =>
    api.get(`/accounts-payable/invoices/${pathSegment(id)}`, options),
  postInvoice: (id: string, options?: ApiRequestOptions) =>
    api.post(
      `/accounts-payable/invoices/${pathSegment(id)}/post`,
      undefined,
      options,
    ),
  credits: (options?: ApiRequestOptions) =>
    api.get("/supplier-credit-notes", options),
  createCredit: (payload: unknown, options?: ApiRequestOptions) =>
    api.post("/supplier-credit-notes", payload, options),
  credit: (id: string, options?: ApiRequestOptions) =>
    api.get(`/supplier-credit-notes/${pathSegment(id)}`, options),
  editCredit: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.put(`/supplier-credit-notes/${pathSegment(id)}`, payload, options),
  postCredit: (id: string, options?: ApiRequestOptions) =>
    api.post(
      `/supplier-credit-notes/${pathSegment(id)}/post`,
      undefined,
      options,
    ),
  payments: (options?: ApiRequestOptions) =>
    api.get("/supplier-payments", options),
  createPayment: (payload: unknown, options?: ApiRequestOptions) =>
    api.post("/supplier-payments", payload, options),
  payment: (id: string, options?: ApiRequestOptions) =>
    api.get(`/supplier-payments/${pathSegment(id)}`, options),
  editPayment: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.put(`/supplier-payments/${pathSegment(id)}`, payload, options),
  postPayment: (id: string, options?: ApiRequestOptions) =>
    api.post(`/supplier-payments/${pathSegment(id)}/post`, undefined, options),
  allocate: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.post(
      `/supplier-payments/${pathSegment(id)}/allocations`,
      payload,
      options,
    ),
  allocations: (id: string, options?: ApiRequestOptions) =>
    api.get(`/supplier-payments/${pathSegment(id)}/allocations`, options),
  reverse: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.post(
      `/accounts-payable/allocations/${pathSegment(id)}/reverse`,
      payload,
      options,
    ),
  ledger: (options?: ApiRequestOptions) =>
    api.get("/accounts-payable/ledger", options),
  outstanding: (options?: ApiRequestOptions) =>
    api.get("/accounts-payable/outstanding", options),
  ageing: (options?: ApiRequestOptions) =>
    api.get("/accounts-payable/ageing", options),
  statement: (supplierId: string, options?: ApiRequestOptions) =>
    api.get(
      `/accounts-payable/suppliers/${pathSegment(supplierId)}/statement`,
      options,
    ),
  summary: (options?: ApiRequestOptions) =>
    api.get("/accounts-payable/summary", options),
};
