import { api, pathSegment } from "@/lib/api/client";
import type { ApiRequestOptions } from "@/types/api.types";

export const branchesApi = {
  stockLocationCreate: (
    branchId: string,
    payload: unknown,
    options?: ApiRequestOptions,
  ) =>
    api.post(
      `/branches/${pathSegment(branchId)}/stock-locations`,
      payload,
      options,
    ),
  stockLocationList: (branchId: string, options?: ApiRequestOptions) =>
    api.get(`/branches/${pathSegment(branchId)}/stock-locations`, options),
  stockLocationGet: (id: string, options?: ApiRequestOptions) =>
    api.get(`/stock-locations/${pathSegment(id)}`, options),
  stockLocationUpdate: (
    id: string,
    payload: unknown,
    options?: ApiRequestOptions,
  ) => api.put(`/stock-locations/${pathSegment(id)}`, payload, options),
  stockLocationRemove: (id: string, options?: ApiRequestOptions) =>
    api.delete(`/stock-locations/${pathSegment(id)}`, options),
  stockLocationStatus: (
    id: string,
    payload: unknown,
    options?: ApiRequestOptions,
  ) =>
    api.patch(`/stock-locations/${pathSegment(id)}/status`, payload, options),
  stockLocationSetDefault: (id: string, options?: ApiRequestOptions) =>
    api.post(
      `/stock-locations/${pathSegment(id)}/set-default`,
      undefined,
      options,
    ),
  create: (payload: unknown, options?: ApiRequestOptions) =>
    api.post("/branches", payload, options),
  list: (options?: ApiRequestOptions) => api.get("/branches", options),
  get: (id: string, options?: ApiRequestOptions) =>
    api.get(`/branches/${pathSegment(id)}`, options),
  update: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.put(`/branches/${pathSegment(id)}`, payload, options),
  remove: (id: string, options?: ApiRequestOptions) =>
    api.delete(`/branches/${pathSegment(id)}`, options),
  status: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.patch(`/branches/${pathSegment(id)}/status`, payload, options),
  main: (id: string, options?: ApiRequestOptions) =>
    api.post(`/branches/${pathSegment(id)}/set-main`, undefined, options),
};
