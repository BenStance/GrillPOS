// /features/sales/api/pos.keys.ts
import type { PosScope } from "@/features/sales/types/pos.types";

export const posKeys = {
  // ----------------------------------------------------------------
  // Root
  // ----------------------------------------------------------------
  all: ["pos"] as const,

  // ----------------------------------------------------------------
  // Initialization
  // ----------------------------------------------------------------
  initialize: (scope?: PosScope) =>
    [...posKeys.all, "initialize", scope] as const,

  // ----------------------------------------------------------------
  // Menu
  // ----------------------------------------------------------------
  menu: (filters?: Record<string, unknown>) =>
    [...posKeys.all, "menu", filters] as const,

  menuCategories: (branchId?: string) =>
    [...posKeys.all, "menu-categories", branchId] as const,

  // ----------------------------------------------------------------
  // Tables
  // ----------------------------------------------------------------
  tables: (branchId?: string) =>
    [...posKeys.all, "tables", branchId] as const,

  // ----------------------------------------------------------------
  // Tabs
  // ----------------------------------------------------------------
  tabs: (filters?: Record<string, unknown>) =>
    [...posKeys.all, "tabs", filters] as const,

  tab: (tabId?: string) =>
    [...posKeys.all, "tab", tabId] as const,

  // ----------------------------------------------------------------
  // Orders
  // ----------------------------------------------------------------
  order: (orderId?: string) =>
    [...posKeys.all, "order", orderId] as const,

  orderPayments: (orderId?: string) =>
    [...posKeys.all, "order", orderId, "payments"] as const,

  orderReceipt: (orderId?: string) =>
    [...posKeys.all, "order", orderId, "receipt"] as const,
} as const;