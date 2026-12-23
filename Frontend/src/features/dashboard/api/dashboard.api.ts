import { api } from "@/lib/api/client";
import type { ApiQuery, ApiRequestOptions } from "@/types/api.types";

export type DashboardPeriod = "TODAY" | "THIS_WEEK" | "THIS_MONTH" | "THIS_YEAR" | "CUSTOM";
export type DashboardGroupBy = "HOUR" | "DAY" | "WEEK" | "MONTH" | "YEAR";
export type DashboardFilters = { period?: DashboardPeriod; from?: string; to?: string; branchId?: string; timezone?: string };
export type DashboardTrendFilters = DashboardFilters & { groupBy?: DashboardGroupBy };
export type DashboardPeriodResult = { from: string; to: string; timezone: string; currency: "TZS"; branchId: string | null };
export type Statistic = {
  marginPercentage: any; value: number; previousValue: number; changeValue: number; changePercentage: number; trend: "UP" | "DOWN" | "UNCHANGED" 
};
export type ChartResult = { period: DashboardPeriodResult; currency: "TZS"; labels: string[]; datasets: Array<{ key: string; label: string; data: number[] }> };
export type BusinessDashboardSummary = { period: DashboardPeriodResult; sales: Statistic & { transactions: number; averageTicket: number }; expenses: Statistic; profit: Statistic; inventory: { lowStockItems: number; value: number }; shifts: { open: number; closing: number } };
export type DashboardBreakdownItem = { label: string; value: number; transactions?: number; quantity?: number; categoryId?: string };
export type DashboardBreakdown = { period: DashboardPeriodResult; currency: "TZS"; items: DashboardBreakdownItem[] };
export type BranchPerformanceItem = { branchId: string; name: string; revenue: number; transactions: number };
export type BranchPerformance = { period: DashboardPeriodResult; currency: "TZS"; branchCount: number; items: BranchPerformanceItem[] };
export type OwnerAttentionItems = {
  lowStock: Array<{ productId: string; name: string; availableQuantity: number; minimumStock: number }>;
  openShifts: Array<{ id: string; shiftNumber: string; branchName: string; openedAt: string }>;
  openTabs: Array<{ id: string; tabNumber: string; totalAmount: number; balanceDue: number; openedAt: string }>;
  pendingApprovals: Array<{ id: string; documentType: string; documentId: string; createdAt: string }>;
};

const options = (query?: DashboardFilters, request?: ApiRequestOptions): ApiRequestOptions => ({ ...request, query: query as ApiQuery });

export const dashboardApi = {
  summary: (query?: DashboardFilters, request?: ApiRequestOptions) => api.get<BusinessDashboardSummary>("/dashboard/summary", options(query, request)),
  salesTrend: (query?: DashboardTrendFilters, request?: ApiRequestOptions) => api.get<ChartResult>("/dashboard/sales-trend", options(query, request)),
  salesByCategory: (query?: DashboardFilters, request?: ApiRequestOptions) => api.get("/dashboard/sales-by-category", options(query, request)),
  topSellingItems: (query?: DashboardFilters & { limit?: number; sortBy?: "REVENUE" | "QUANTITY" }, request?: ApiRequestOptions) => api.get("/dashboard/top-selling-items", options(query, request)),
  paymentMethods: (query?: DashboardFilters, request?: ApiRequestOptions) => api.get("/dashboard/payment-methods", options(query, request)),
  expensesTrend: (query?: DashboardTrendFilters, request?: ApiRequestOptions) => api.get<ChartResult>("/dashboard/expenses-trend", options(query, request)),
  expensesByCategory: (query?: DashboardFilters, request?: ApiRequestOptions) => api.get("/dashboard/expenses-by-category", options(query, request)),
  profitabilityTrend: (query?: DashboardTrendFilters, request?: ApiRequestOptions) => api.get<ChartResult>("/dashboard/profitability-trend", options(query, request)),
  inventoryOverview: (query?: DashboardFilters, request?: ApiRequestOptions) => api.get("/dashboard/inventory-overview", options(query, request)),
  branchPerformance: (query?: DashboardFilters, request?: ApiRequestOptions) => api.get("/dashboard/branch-performance", options(query, request)),
  shiftSummary: (query?: DashboardFilters, request?: ApiRequestOptions) => api.get("/dashboard/shift-summary", options(query, request)),
  attentionItems: (query?: DashboardFilters, request?: ApiRequestOptions) => api.get("/dashboard/attention-items", options(query, request)),
  owner: {
    root: (query?: DashboardFilters, request?: ApiRequestOptions) => api.get<BusinessDashboardSummary>("/dashboard/owner", options(query, request)),
    summary: (query?: DashboardFilters, request?: ApiRequestOptions) => api.get<BusinessDashboardSummary>("/dashboard/owner/summary", options(query, request)),
    salesTrend: (query?: DashboardTrendFilters, request?: ApiRequestOptions) => api.get<ChartResult>("/dashboard/owner/sales-trend", options(query, request)),
    salesByCategory: (query?: DashboardFilters, request?: ApiRequestOptions) => api.get<DashboardBreakdown>("/dashboard/owner/sales-by-category", options(query, request)),
    paymentMethods: (query?: DashboardFilters, request?: ApiRequestOptions) => api.get<DashboardBreakdown>("/dashboard/owner/payment-methods", options(query, request)),
    profitabilityTrend: (query?: DashboardTrendFilters, request?: ApiRequestOptions) => api.get<ChartResult>("/dashboard/owner/profitability-trend", options(query, request)),
    expensesByCategory: (query?: DashboardFilters, request?: ApiRequestOptions) => api.get<DashboardBreakdown>("/dashboard/owner/expenses-by-category", options(query, request)),
    branchPerformance: (query?: DashboardFilters, request?: ApiRequestOptions) => api.get<BranchPerformance>("/dashboard/owner/branch-performance", options(query, request)),
    attentionItems: (query?: DashboardFilters, request?: ApiRequestOptions) => api.get<OwnerAttentionItems>("/dashboard/owner/attention-items", options(query, request)),
  },
};
