import { api, pathSegment } from "@/lib/api/client";
import type { ApiRequestOptions } from "@/types/api.types";

export const expensesApi = {
  categories: (options?: ApiRequestOptions) =>
    api.get("/expense-categories", options),
  category: (payload: unknown, options?: ApiRequestOptions) =>
    api.post("/expense-categories", payload, options),
  updateCategory: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.put(`/expense-categories/${pathSegment(id)}`, payload, options),
  categoryStatus: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.patch(
      `/expense-categories/${pathSegment(id)}/status`,
      payload,
      options,
    ),
  list: (options?: ApiRequestOptions) => api.get("/expenses", options),
  create: (payload: unknown, options?: ApiRequestOptions) =>
    api.post("/expenses", payload, options),
  get: (id: string, options?: ApiRequestOptions) =>
    api.get(`/expenses/${pathSegment(id)}`, options),
  update: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.put(`/expenses/${pathSegment(id)}`, payload, options),
  post: (id: string, options?: ApiRequestOptions) =>
    api.post(`/expenses/${pathSegment(id)}/post`, undefined, options),
  cancel: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.post(`/expenses/${pathSegment(id)}/cancel`, payload, options),
};
