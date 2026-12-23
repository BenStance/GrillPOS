import { api, pathSegment } from "@/lib/api/client";
import type { ApiRequestOptions } from "@/types/api.types";

export const settingsApi = {
  get: (options?: ApiRequestOptions) => api.get("/settings", options),
  business: (payload: unknown, options?: ApiRequestOptions) =>
    api.put("/settings/business", payload, options),
  branch: (branchId: string, payload: unknown, options?: ApiRequestOptions) =>
    api.put(`/settings/branch/${pathSegment(branchId)}`, payload, options),
  currencies: (options?: ApiRequestOptions) => api.get("/currencies", options),
  taxRateList: (options?: ApiRequestOptions) => api.get("/tax-rates", options),
  taxRateCreate: (payload: unknown, options?: ApiRequestOptions) =>
    api.post("/tax-rates", payload, options),
  taxRateGet: (id: string, options?: ApiRequestOptions) =>
    api.get(`/tax-rates/${pathSegment(id)}`, options),
  taxRateUpdate: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.put(`/tax-rates/${pathSegment(id)}`, payload, options),
  taxRateStatus: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.patch(`/tax-rates/${pathSegment(id)}/status`, payload, options),
  taxRateDefault: (id: string, options?: ApiRequestOptions) =>
    api.post(`/tax-rates/${pathSegment(id)}/set-default`, undefined, options),
  numberSequenceList: (options?: ApiRequestOptions) =>
    api.get("/number-sequences", options),
  numberSequencePreview: (documentType: string, branchId?: string, options?: ApiRequestOptions) =>
    api.get<{ configured: boolean; preview: string | null; documentType: string }>("/number-sequences/preview", {
      ...options,
      query: { documentType, ...(branchId ? { branchId } : {}) },
    }),
  numberSequenceCreate: (payload: unknown, options?: ApiRequestOptions) =>
    api.post("/number-sequences", payload, options),
  numberSequenceGet: (id: string, options?: ApiRequestOptions) =>
    api.get(`/number-sequences/${pathSegment(id)}`, options),
  numberSequenceUpdate: (
    id: string,
    payload: unknown,
    options?: ApiRequestOptions,
  ) => api.put(`/number-sequences/${pathSegment(id)}`, payload, options),
  numberSequenceStatus: (
    id: string,
    payload: unknown,
    options?: ApiRequestOptions,
  ) =>
    api.patch(`/number-sequences/${pathSegment(id)}/status`, payload, options),
};
