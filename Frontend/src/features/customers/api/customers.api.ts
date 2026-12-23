import { api, pathSegment } from "@/lib/api/client";
import type { ApiRequestOptions } from "@/types/api.types";
import type { CustomerGroup, CustomerGroupPayload } from "../customers.types";

export const customersApi = {
  list: (options?: ApiRequestOptions) => api.get<CustomerGroup[]>("/customer-groups", options),
  create: (payload: CustomerGroupPayload, options?: ApiRequestOptions) =>
    api.post<CustomerGroup>("/customer-groups", payload, options),
  get: (id: string, options?: ApiRequestOptions) =>
    api.get<CustomerGroup>(`/customer-groups/${pathSegment(id)}`, options),
  update: (id: string, payload: CustomerGroupPayload, options?: ApiRequestOptions) =>
    api.put<CustomerGroup>(`/customer-groups/${pathSegment(id)}`, payload, options),
  status: (id: string, isActive: boolean, options?: ApiRequestOptions) =>
    api.patch<CustomerGroup>(`/customer-groups/${pathSegment(id)}/status`, { isActive }, options),
  set: (id: string, options?: ApiRequestOptions) =>
    api.post<CustomerGroup>(
      `/customer-groups/${pathSegment(id)}/set-default`,
      undefined,
      options,
    ),
};
