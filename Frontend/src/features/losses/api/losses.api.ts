import { api, pathSegment } from "@/lib/api/client";
import type { ApiRequestOptions } from "@/types/api.types";

export const lossesApi = {
  reasons: (includeInactive = false, options?: ApiRequestOptions) =>
    api.get("/controlled-consumption-reasons", {
      ...options,
      query: { ...options?.query, includeInactive },
    }),
  createReason: (payload: unknown, options?: ApiRequestOptions) =>
    api.post("/controlled-consumption-reasons", payload, options),
  updateReason: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.put(
      `/controlled-consumption-reasons/${pathSegment(id)}`,
      payload,
      options,
    ),
  setReasonStatus: (
    id: string,
    payload: unknown,
    options?: ApiRequestOptions,
  ) =>
    api.patch(
      `/controlled-consumption-reasons/${pathSegment(id)}/status`,
      payload,
      options,
    ),
  list: (options?: ApiRequestOptions) =>
    api.get("/controlled-consumptions", options),
  create: (payload: unknown, options?: ApiRequestOptions) =>
    api.post("/controlled-consumptions", payload, options),
  get: (id: string, options?: ApiRequestOptions) =>
    api.get(`/controlled-consumptions/${pathSegment(id)}`, options),
  update: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.put(`/controlled-consumptions/${pathSegment(id)}`, payload, options),
  submit: (id: string, options?: ApiRequestOptions) =>
    api.post(
      `/controlled-consumptions/${pathSegment(id)}/submit-for-approval`,
      undefined,
      options,
    ),
  post: (id: string, options?: ApiRequestOptions) =>
    api.post(
      `/controlled-consumptions/${pathSegment(id)}/post`,
      undefined,
      options,
    ),
  cancel: (id: string, options?: ApiRequestOptions) =>
    api.post(
      `/controlled-consumptions/${pathSegment(id)}/cancel`,
      undefined,
      options,
    ),
};
