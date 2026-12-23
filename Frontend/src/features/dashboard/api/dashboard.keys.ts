import type { DashboardFilters } from "./dashboard.api";
export const dashboardKeys = {
  all: ["dashboard"] as const,
  endpoint: (name: string, filters?: DashboardFilters) => [...dashboardKeys.all, name, filters] as const,
  summary: (filters?: DashboardFilters) => dashboardKeys.endpoint("summary", filters),
  salesTrend: (filters?: DashboardFilters) => dashboardKeys.endpoint("sales-trend", filters),
  profitability: (filters?: DashboardFilters) => dashboardKeys.endpoint("profitability-trend", filters),
  owner: {
    summary: (filters?: DashboardFilters) => [...dashboardKeys.all, "owner", "summary", filters] as const,
    salesTrend: (filters?: DashboardFilters) => [...dashboardKeys.all, "owner", "sales-trend", filters] as const,
    salesByCategory: (filters?: DashboardFilters) => [...dashboardKeys.all, "owner", "sales-by-category", filters] as const,
    paymentMethods: (filters?: DashboardFilters) => [...dashboardKeys.all, "owner", "payment-methods", filters] as const,
    profitability: (filters?: DashboardFilters) => [...dashboardKeys.all, "owner", "profitability-trend", filters] as const,
    expensesByCategory: (filters?: DashboardFilters) => [...dashboardKeys.all, "owner", "expenses-by-category", filters] as const,
    branches: (filters?: DashboardFilters) => [...dashboardKeys.all, "owner", "branch-performance", filters] as const,
    attention: (filters?: DashboardFilters) => [...dashboardKeys.all, "owner", "attention", filters] as const,
  },
};
