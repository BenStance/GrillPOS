import { api, pathSegment } from "@/lib/api/client";
import type { ApiRequestOptions } from "@/types/api.types";

export const inventoryVarianceApi = {
  list: (options?: ApiRequestOptions) =>
    api.get("/inventory-variance/sessions", options),
  create: (payload: unknown, options?: ApiRequestOptions) =>
    api.post("/inventory-variance/sessions", payload, options),
  detail: (id: string, options?: ApiRequestOptions) =>
    api.get(`/inventory-variance/sessions/${pathSegment(id)}`, options),
  calc: (id: string, options?: ApiRequestOptions) =>
    api.post(
      `/inventory-variance/sessions/${pathSegment(id)}/calculate`,
      undefined,
      options,
    ),
  investigate: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.post(
      `/inventory-variance/sessions/${pathSegment(id)}/start-investigation`,
      payload,
      options,
    ),
  updateInvestigationLine: (
    id: string,
    payload: unknown,
    options?: ApiRequestOptions,
  ) =>
    api.put(
      `/inventory-variance/lines/${pathSegment(id)}/investigation`,
      payload,
      options,
    ),
  createResolution: (
    id: string,
    payload: unknown,
    options?: ApiRequestOptions,
  ) =>
    api.post(
      `/inventory-variance/lines/${pathSegment(id)}/create-resolution`,
      payload,
      options,
    ),
  resolve: (id: string, options?: ApiRequestOptions) =>
    api.post(
      `/inventory-variance/sessions/${pathSegment(id)}/resolve`,
      undefined,
      options,
    ),
  cancel: (id: string, options?: ApiRequestOptions) =>
    api.post(
      `/inventory-variance/sessions/${pathSegment(id)}/cancel`,
      undefined,
      options,
    ),
  summary: (options?: ApiRequestOptions) =>
    api.get("/inventory-variance/summary", options),
  product: (options?: ApiRequestOptions) =>
    api.get("/inventory-variance/by-product", options),
  location: (options?: ApiRequestOptions) =>
    api.get("/inventory-variance/by-location", options),
};
