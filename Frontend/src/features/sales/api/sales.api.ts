import { api, pathSegment } from "@/lib/api/client";
import type { ApiRequestOptions } from "@/types/api.types";

export const salesApi = {
  tabs: (options?: ApiRequestOptions) => api.get("/sales/tabs", options),
  open: (payload: unknown, options?: ApiRequestOptions) =>
    api.post("/sales/tabs", payload, options),
  tab: (id: string, options?: ApiRequestOptions) =>
    api.get(`/sales/tabs/${pathSegment(id)}`, options),
  update: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.put(`/sales/tabs/${pathSegment(id)}`, payload, options),
  table: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.post(`/sales/tabs/${pathSegment(id)}/transfer-table`, payload, options),
  waiter: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.post(
      `/sales/tabs/${pathSegment(id)}/transfer-waiter`,
      payload,
      options,
    ),
  cancelTab: (id: string, options?: ApiRequestOptions) =>
    api.post(`/sales/tabs/${pathSegment(id)}/cancel`, undefined, options),
  close: (id: string, options?: ApiRequestOptions) =>
    api.post(`/sales/tabs/${pathSegment(id)}/close`, undefined, options),
  order: (tabId: string, payload: unknown, options?: ApiRequestOptions) =>
    api.post(`/sales/tabs/${pathSegment(tabId)}/orders`, payload, options),
  getOrder: (id: string, options?: ApiRequestOptions) =>
    api.get(`/sales/orders/${pathSegment(id)}`, options),
  line: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.post(`/sales/orders/${pathSegment(id)}/lines`, payload, options),
  updateLine: (
    orderId: string,
    lineId: string,
    payload: unknown,
    options?: ApiRequestOptions,
  ) =>
    api.put(
      `/sales/orders/${pathSegment(orderId)}/lines/${pathSegment(lineId)}`,
      payload,
      options,
    ),
  deleteLine: (orderId: string, lineId: string, options?: ApiRequestOptions) =>
    api.delete(
      `/sales/orders/${pathSegment(orderId)}/lines/${pathSegment(lineId)}`,
      options,
    ),
  confirm: (id: string, options?: ApiRequestOptions) =>
    api.post(`/sales/orders/${pathSegment(id)}/confirm`, undefined, options),
  send: (id: string, options?: ApiRequestOptions) =>
    api.post(`/sales/orders/${pathSegment(id)}/send`, undefined, options),
  cancelOrder: (id: string, options?: ApiRequestOptions) =>
    api.post(`/sales/orders/${pathSegment(id)}/cancel`, undefined, options),
  void: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.post(`/sales/order-lines/${pathSegment(id)}/void`, payload, options),
  discount: (tabId: string, payload: unknown, options?: ApiRequestOptions) =>
    api.post(`/sales/tabs/${pathSegment(tabId)}/discounts`, payload, options),
  lineDiscount: (
    lineId: string,
    payload: unknown,
    options?: ApiRequestOptions,
  ) =>
    api.post(
      `/sales/order-lines/${pathSegment(lineId)}/discounts`,
      payload,
      options,
    ),
  removeDiscount: (id: string, options?: ApiRequestOptions) =>
    api.delete(`/sales/discounts/${pathSegment(id)}`, options),
  payments: (tabId: string, options?: ApiRequestOptions) =>
    api.get(`/sales/tabs/${pathSegment(tabId)}/payments`, options),
  pay: (tabId: string, payload: unknown, options?: ApiRequestOptions) =>
    api.post(`/sales/tabs/${pathSegment(tabId)}/payments`, payload, options),
  reverse: (id: string, payload: unknown, options?: ApiRequestOptions) =>
    api.post(`/sales/payments/${pathSegment(id)}/reverse`, payload, options),
  receiptList: (options?: ApiRequestOptions) => api.get("/receipts", options),
  receiptGet: (id: string, options?: ApiRequestOptions) =>
    api.get(`/receipts/${pathSegment(id)}`, options),
  receiptPrint: (id: string, options?: ApiRequestOptions) =>
    api.post(`/receipts/${pathSegment(id)}/reprint`, undefined, options),
};
