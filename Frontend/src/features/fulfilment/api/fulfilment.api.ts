import { api, pathSegment } from "@/lib/api/client";
import type { ApiRequestOptions } from "@/types/api.types";
import type { OrderTicket, TicketFilterStatus, TicketStatus } from "../fulfilment.types";
const query = (filters: Record<string, string | number | undefined>, options?: ApiRequestOptions): ApiRequestOptions => ({ ...options, query: filters });
export const fulfilmentApi = {
  list: (filters: { station?: "KITCHEN" | "BAR"; status?: TicketFilterStatus; page?: number; limit?: number } = {}, options?: ApiRequestOptions) => api.get<OrderTicket[]>("/fulfilment/tickets", query(filters, options)),
  get: (id: string, options?: ApiRequestOptions) => api.get<OrderTicket>(`/fulfilment/tickets/${pathSegment(id)}`, options),
  accept: (id: string, options?: ApiRequestOptions) => api.post<OrderTicket>(`/fulfilment/tickets/${pathSegment(id)}/accept`, undefined, options),
  start: (id: string, options?: ApiRequestOptions) => api.post<OrderTicket>(`/fulfilment/tickets/${pathSegment(id)}/start`, undefined, options),
  ready: (id: string, options?: ApiRequestOptions) => api.post<OrderTicket>(`/fulfilment/tickets/${pathSegment(id)}/ready`, undefined, options),
  complete: (id: string, options?: ApiRequestOptions) => api.post<OrderTicket>(`/fulfilment/tickets/${pathSegment(id)}/complete`, undefined, options),
  line: (id: string, status: TicketStatus, options?: ApiRequestOptions) => api.patch(`/fulfilment/ticket-lines/${pathSegment(id)}/status`, { status }, options),
  cancel: (id: string, reason: string, options?: ApiRequestOptions) => api.post(`/fulfilment/tickets/${pathSegment(id)}/cancel`, { reason }, options),
};
