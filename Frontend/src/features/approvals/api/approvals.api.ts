import { api, pathSegment } from "@/lib/api/client";
import type { ApiRequestOptions } from "@/types/api.types";

export const approvalsApi = {
  workflows: (options?: ApiRequestOptions) =>
    api.get("/approval-workflows", options),
  create: (payload: unknown, options?: ApiRequestOptions) =>
    api.post("/approval-workflows", payload, options),
  getWorkflow: (id: string, options?: ApiRequestOptions) =>
    api.get(`/approval-workflows/${pathSegment(id)}`, options),
  update: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.put(`/approval-workflows/${pathSegment(id)}`, payload, options),
  setStatus: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.patch(
      `/approval-workflows/${pathSegment(id)}/status`,
      payload,
      options,
    ),
  list: (options?: ApiRequestOptions) => api.get("/approvals", options),
  pending: (options?: ApiRequestOptions) =>
    api.get("/approvals/pending", options),
  detail: (id: string, options?: ApiRequestOptions) =>
    api.get(`/approvals/${pathSegment(id)}`, options),
  approve: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.post(`/approvals/${pathSegment(id)}/approve`, payload, options),
  reject: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.post(`/approvals/${pathSegment(id)}/reject`, payload, options),
  ret: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.post(`/approvals/${pathSegment(id)}/return`, payload, options),
  cancel: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.post(`/approvals/${pathSegment(id)}/cancel`, payload, options),
  purchase: (id: string, options?: ApiRequestOptions) =>
    api.post(
      `/purchase-orders/${pathSegment(id)}/submit-for-approval`,
      undefined,
      options,
    ),
  adjustment: (id: string, options?: ApiRequestOptions) =>
    api.post(
      `/stock-adjustments/${pathSegment(id)}/submit-for-approval`,
      undefined,
      options,
    ),
  expense: (id: string, options?: ApiRequestOptions) =>
    api.post(
      `/expenses/${pathSegment(id)}/submit-for-approval`,
      undefined,
      options,
    ),
};
