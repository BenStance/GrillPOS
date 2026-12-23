import { api, pathSegment } from "@/lib/api/client";
import type { ApiRequestOptions } from "@/types/api.types";

export const reconciliationApi = {
  accounts: (options?: ApiRequestOptions) =>
    api.get("/payment-reconciliations/accounts", options),
  createAccount: (payload: unknown, options?: ApiRequestOptions) =>
    api.post("/payment-reconciliations/accounts", payload, options),
  sessions: (options?: ApiRequestOptions) =>
    api.get("/payment-reconciliations/sessions", options),
  session: (payload: unknown, options?: ApiRequestOptions) =>
    api.post("/payment-reconciliations/sessions", payload, options),
  detail: (id: string, options?: ApiRequestOptions) =>
    api.get(`/payment-reconciliations/sessions/${pathSegment(id)}`, options),
  load: (id: string, options?: ApiRequestOptions) =>
    api.post(
      `/payment-reconciliations/sessions/${pathSegment(id)}/load-expected`,
      undefined,
      options,
    ),
  addStatementLine: (
    id: string,
    payload: unknown,
    options?: ApiRequestOptions,
  ) =>
    api.post(
      `/payment-reconciliations/sessions/${pathSegment(id)}/statement-lines`,
      payload,
      options,
    ),
  listStatementLines: (id: string, options?: ApiRequestOptions) =>
    api.get(
      `/payment-reconciliations/sessions/${pathSegment(id)}/statement-lines`,
      options,
    ),
  auto: (id: string, options?: ApiRequestOptions) =>
    api.post(
      `/payment-reconciliations/sessions/${pathSegment(id)}/auto-match`,
      undefined,
      options,
    ),
  match: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.post(
      `/payment-reconciliations/sessions/${pathSegment(id)}/matches`,
      payload,
      options,
    ),
  review: (id: string, options?: ApiRequestOptions) =>
    api.post(
      `/payment-reconciliations/sessions/${pathSegment(id)}/start-review`,
      undefined,
      options,
    ),
  complete: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.post(
      `/payment-reconciliations/sessions/${pathSegment(id)}/complete`,
      payload,
      options,
    ),
  cancel: (id: string, options?: ApiRequestOptions) =>
    api.post(
      `/payment-reconciliations/sessions/${pathSegment(id)}/cancel`,
      undefined,
      options,
    ),
  unmatched: (id: string, options?: ApiRequestOptions) =>
    api.get(
      `/payment-reconciliations/sessions/${pathSegment(id)}/unmatched`,
      options,
    ),
  summary: (id: string, options?: ApiRequestOptions) =>
    api.get(
      `/payment-reconciliations/sessions/${pathSegment(id)}/summary`,
      options,
    ),
};
