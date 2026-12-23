import type { PurchasingFilters } from "../purchasing.types";
export const purchasingKeys = {
  all: ["purchasing"] as const,
  orders: (filters?: PurchasingFilters) =>
    ["purchasing", "orders", filters ?? {}] as const,
  order: (id: string) => ["purchasing", "order", id] as const,
  receipts: (filters?: PurchasingFilters) =>
    ["purchasing", "receipts", filters ?? {}] as const,
  receipt: (id: string) => ["purchasing", "receipt", id] as const,
  invoices: (filters?: PurchasingFilters) =>
    ["purchasing", "invoices", filters ?? {}] as const,
  invoice: (id: string) => ["purchasing", "invoice", id] as const,
  returns: (filters?: PurchasingFilters) =>
    ["purchasing", "returns", filters ?? {}] as const,
  return: (id: string) => ["purchasing", "return", id] as const,
};
