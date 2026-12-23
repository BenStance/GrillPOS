import { createId } from "@/lib/random-id";
import { api, pathSegment } from "@/lib/api/client";
import type { ApiRequestOptions } from "@/types/api.types";
import type {
  Supplier,
  SupplierFilters,
  SupplierInput,
  SupplierPage,
  SupplierProduct,
  SupplierProductInput,
} from "../suppliers.types";

const withQuery = (
  filters: SupplierFilters,
  options?: ApiRequestOptions,
): ApiRequestOptions => ({ ...options, query: filters });

export const suppliersApi = {
  list: (filters: SupplierFilters = {}, options?: ApiRequestOptions) =>
    api.get<SupplierPage>("/suppliers", withQuery(filters, options)),
  create: (payload: SupplierInput, options?: ApiRequestOptions) =>
    api.post<Supplier>("/suppliers", payload, {
      ...options,
      idempotencyKey: options?.idempotencyKey ?? createId(),
    }),
  get: (id: string, options?: ApiRequestOptions) =>
    api.get<Supplier>(`/suppliers/${pathSegment(id)}`, options),
  update: (id: string, payload: SupplierInput, options?: ApiRequestOptions) =>
    api.put<Supplier>(`/suppliers/${pathSegment(id)}`, payload, options),
  remove: (id: string, options?: ApiRequestOptions) =>
    api.delete(`/suppliers/${pathSegment(id)}`, options),
  status: (
    id: string,
    payload: { isActive: boolean },
    options?: ApiRequestOptions,
  ) =>
    api.patch<Supplier>(
      `/suppliers/${pathSegment(id)}/status`,
      payload,
      options,
    ),
  products: (id: string, options?: ApiRequestOptions) =>
    api.get<SupplierProduct[]>(
      `/suppliers/${pathSegment(id)}/products`,
      options,
    ),
  product: (
    id: string,
    payload: SupplierProductInput,
    options?: ApiRequestOptions,
  ) =>
    api.post<SupplierProduct>(
      `/suppliers/${pathSegment(id)}/products`,
      payload,
      options,
    ),
  preferred: (id: string, rid: string, options?: ApiRequestOptions) =>
    api.post(
      `/suppliers/${pathSegment(id)}/products/${pathSegment(rid)}/set-preferred`,
      undefined,
      options,
    ),
};
