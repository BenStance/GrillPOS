import { api } from "@/lib/api/client";
import type { ApiRequestOptions } from "@/types/api.types";
import type { TrialBalanceLine } from "@/features/accounting/accounting.types";
import type {
  AdvancedInventory,
  BranchPerformance,
  CashMovement,
  ExpenseDetail,
  ExpenseGroup,
  ExpenseSummary,
  InventoryConsistency,
  InventoryMovement,
  InventoryValuation,
  LowStock,
  OutstandingOrder,
  ProfitabilitySummary,
  PurchaseProduct,
  PurchaseSummary,
  PurchaseSupplier,
  RecipeCostReport,
  ReportEnvelope,
  ReportFilters,
  SalesPayment,
  SalesPeriod,
  SalesProduct,
  SalesSummary,
  SalesUser,
  ShiftPayment,
  ShiftSummary,
  WastageRow,
} from "../reports.types";

const options = (
  filters: ReportFilters,
  request?: ApiRequestOptions,
): ApiRequestOptions => ({
  ...request,
  query: { ...filters, branchIds: filters.branchIds?.join(",") },
});
const report = <T>(
  path: string,
  filters: ReportFilters = {},
  request?: ApiRequestOptions,
) => api.get<ReportEnvelope<T>>(path, options(filters, request));
const advanced = <T>(
  path: string,
  filters: ReportFilters = {},
  request?: ApiRequestOptions,
) => api.get<T>(path, options(filters, request));

export const reportsApi = {
  trialBalance: (
    filters: { dateFrom?: string; dateTo?: string } = {},
    request?: ApiRequestOptions,
  ) =>
    api.get<TrialBalanceLine[]>(
      "/accounting/trial-balance",
      options(filters, request),
    ),
  salesSummary: (filters: ReportFilters = {}, request?: ApiRequestOptions) =>
    report<SalesSummary>("/reports/sales/summary", filters, request),
  salesByPeriod: (filters: ReportFilters = {}, request?: ApiRequestOptions) =>
    report<SalesPeriod[]>("/reports/sales/by-period", filters, request),
  salesByProduct: (filters: ReportFilters = {}, request?: ApiRequestOptions) =>
    report<SalesProduct[]>("/reports/sales/by-product", filters, request),
  salesByCategory: (filters: ReportFilters = {}, request?: ApiRequestOptions) =>
    report<SalesProduct[]>("/reports/sales/by-category", filters, request),
  salesByPaymentMethod: (
    filters: ReportFilters = {},
    request?: ApiRequestOptions,
  ) =>
    report<SalesPayment[]>(
      "/reports/sales/by-payment-method",
      filters,
      request,
    ),
  salesByUser: (filters: ReportFilters = {}, request?: ApiRequestOptions) =>
    report<SalesUser[]>("/reports/sales/by-user", filters, request),
  purchaseSummary: (filters: ReportFilters = {}, request?: ApiRequestOptions) =>
    report<PurchaseSummary>("/reports/purchases/summary", filters, request),
  purchasesBySupplier: (
    filters: ReportFilters = {},
    request?: ApiRequestOptions,
  ) =>
    report<PurchaseSupplier[]>(
      "/reports/purchases/by-supplier",
      filters,
      request,
    ),
  purchasesByProduct: (
    filters: ReportFilters = {},
    request?: ApiRequestOptions,
  ) =>
    report<PurchaseProduct[]>(
      "/reports/purchases/by-product",
      filters,
      request,
    ),
  outstandingPurchaseOrders: (
    filters: ReportFilters = {},
    request?: ApiRequestOptions,
  ) =>
    report<OutstandingOrder[]>(
      "/reports/purchases/outstanding-orders",
      filters,
      request,
    ),
  inventoryValuation: (
    filters: ReportFilters = {},
    request?: ApiRequestOptions,
  ) =>
    report<InventoryValuation[]>(
      "/reports/inventory/valuation",
      filters,
      request,
    ),
  inventoryMovements: (
    filters: ReportFilters = {},
    request?: ApiRequestOptions,
  ) =>
    report<InventoryMovement[]>(
      "/reports/inventory/movements",
      filters,
      request,
    ),
  lowStock: (filters: ReportFilters = {}, request?: ApiRequestOptions) =>
    report<LowStock[]>("/reports/inventory/low-stock", filters, request),
  inventoryCountVariance: (
    filters: ReportFilters = {},
    request?: ApiRequestOptions,
  ) =>
    report<Record<string, unknown>[]>(
      "/reports/inventory/count-variance",
      filters,
      request,
    ),
  inventoryAdjustments: (
    filters: ReportFilters = {},
    request?: ApiRequestOptions,
  ) =>
    report<Record<string, unknown>[]>(
      "/reports/inventory/adjustments",
      filters,
      request,
    ),
  inventoryConsistency: (
    filters: ReportFilters = {},
    request?: ApiRequestOptions,
  ) =>
    report<InventoryConsistency>(
      "/reports/inventory/consistency",
      filters,
      request,
    ),
  expenseSummary: (filters: ReportFilters = {}, request?: ApiRequestOptions) =>
    report<ExpenseSummary>("/reports/expenses/summary", filters, request),
  expensesByCategory: (
    filters: ReportFilters = {},
    request?: ApiRequestOptions,
  ) =>
    report<ExpenseGroup[]>("/reports/expenses/by-category", filters, request),
  expensesByBranch: (
    filters: ReportFilters = {},
    request?: ApiRequestOptions,
  ) => report<ExpenseGroup[]>("/reports/expenses/by-branch", filters, request),
  expenseDetails: (filters: ReportFilters = {}, request?: ApiRequestOptions) =>
    report<ExpenseDetail[]>("/reports/expenses/details", filters, request),
  shiftSummary: (filters: ReportFilters = {}, request?: ApiRequestOptions) =>
    report<ShiftSummary[]>("/reports/shifts/summary", filters, request),
  shiftPaymentReconciliation: (
    filters: ReportFilters = {},
    request?: ApiRequestOptions,
  ) =>
    report<ShiftPayment[]>(
      "/reports/shifts/payment-reconciliation",
      filters,
      request,
    ),
  shiftCashMovements: (
    filters: ReportFilters = {},
    request?: ApiRequestOptions,
  ) =>
    report<CashMovement[]>("/reports/shifts/cash-movements", filters, request),
  profitabilitySummary: (
    filters: ReportFilters = {},
    request?: ApiRequestOptions,
  ) =>
    report<ProfitabilitySummary>(
      "/reports/profitability/summary",
      filters,
      request,
    ),
  profitabilityByProduct: (
    filters: ReportFilters = {},
    request?: ApiRequestOptions,
  ) =>
    report<SalesProduct[]>(
      "/reports/profitability/by-product",
      filters,
      request,
    ),
  profitabilityByCategory: (
    filters: ReportFilters = {},
    request?: ApiRequestOptions,
  ) =>
    report<SalesProduct[]>(
      "/reports/profitability/by-category",
      filters,
      request,
    ),
  profitabilityByBranch: (
    filters: ReportFilters = {},
    request?: ApiRequestOptions,
  ) =>
    report<ProfitabilitySummary>(
      "/reports/profitability/by-branch",
      filters,
      request,
    ),
  recipeCosts: (filters: ReportFilters = {}, request?: ApiRequestOptions) =>
    report<RecipeCostReport[]>("/reports/recipes/cost", filters, request),
  advancedDashboard: (
    filters: ReportFilters = {},
    request?: ApiRequestOptions,
  ) =>
    advanced<{ sales: string; orders: number; outstanding: string }>(
      "/advanced-reports/dashboard",
      filters,
      request,
    ),
  advancedSales: (filters: ReportFilters = {}, request?: ApiRequestOptions) =>
    advanced<
      Array<{ branch_id: string; day: string; orders: number; sales: string }>
    >("/advanced-reports/sales", filters, request),
  compareBranches: (filters: ReportFilters = {}, request?: ApiRequestOptions) =>
    advanced<BranchPerformance[]>(
      "/advanced-reports/branches/compare",
      filters,
      request,
    ),
  advancedInventory: (
    filters: ReportFilters = {},
    request?: ApiRequestOptions,
  ) =>
    advanced<AdvancedInventory[]>(
      "/advanced-reports/inventory",
      filters,
      request,
    ),
  advancedWaste: (filters: ReportFilters = {}, request?: ApiRequestOptions) =>
    advanced<WastageRow[]>("/advanced-reports/waste", filters, request),
};
